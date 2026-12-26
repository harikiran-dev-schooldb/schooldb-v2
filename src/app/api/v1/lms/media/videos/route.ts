import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import {
  buildBunnyEmbedUrl,
  isBunnyStreamConfigured,
  uploadVideoToBunnyStream,
} from "@/features/lms/lib/bunny-stream";
import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import {
  getLmsLessonVideoBlob,
  getLmsLessonVideoLocalPath,
  isBlobStorageKey,
  lmsVideoContentType,
  saveLmsLessonVideo,
} from "@/lib/private-storage";
import { ApiResponse } from "@/lib/response";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const formData = await req.formData();
    const file = formData.get("file");
    const titleField = formData.get("title");
    const customTitle = typeof titleField === "string" ? titleField.trim() : undefined;

    if (!(file instanceof File)) {
      throw new ApiError(400, "Select a video file to upload.");
    }

    if (isBunnyStreamConfigured()) {
      let uploaded;
      try {
        uploaded = await uploadVideoToBunnyStream(file, customTitle);
      } catch (error) {
        throw new ApiError(
          400,
          error instanceof Error ? error.message : "Unable to upload video to Bunny Stream.",
        );
      }

      await recordAuditLog({
        actor: tenant,
        module: "LMS",
        action: "CREATE",
        entityType: "LMS_LESSON_VIDEO",
        summary: `Uploaded LMS lesson video "${file.name}" to Bunny Stream.`,
      });

      return ApiResponse.success(
        {
          url: uploaded.embedUrl,
          provider: uploaded.provider,
          videoId: uploaded.videoId,
          libraryId: uploaded.libraryId,
          hlsUrl: uploaded.hlsUrl,
          fileName: file.name,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
        },
        "Lesson video uploaded to Bunny Stream.",
        201,
      );
    }

    let saved: { storageKey: string; mimeType: string; sizeBytes: number };
    try {
      saved = await saveLmsLessonVideo(file);
    } catch (error) {
      throw new ApiError(
        400,
        error instanceof Error ? error.message : "Unable to upload video.",
      );
    }

    const url = `/api/v1/lms/media/videos?key=${encodeURIComponent(saved.storageKey)}`;

    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "CREATE",
      entityType: "LMS_LESSON_VIDEO",
      summary: `Uploaded LMS lesson video "${file.name}" to local storage.`,
    });

    return ApiResponse.success(
      {
        url,
        provider: "local",
        storageKey: saved.storageKey,
        fileName: file.name,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
      },
      "Lesson video uploaded.",
      201,
    );
  });
}

export async function GET(req: Request) {
  try {
    await requireTenant();
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }

  const { searchParams } = new URL(req.url);

  if (searchParams.get("bunnyEmbed") === "1") {
    const libraryId = searchParams.get("libraryId")?.trim() || "";
    const videoId = searchParams.get("videoId")?.trim() || "";
    const autoplay = searchParams.get("autoplay") === "true";

    if (!/^\d+$/.test(libraryId) || !/^[a-zA-Z0-9_-]{8,64}$/.test(videoId)) {
      return Response.json(
        { success: false, message: "Invalid Bunny Stream video reference." },
        { status: 400 },
      );
    }

    const embedUrl = buildBunnyEmbedUrl(libraryId, videoId, { autoplay });
    return Response.json({
      success: true,
      data: { embedUrl },
    });
  }

  const storageKey = searchParams.get("key")?.trim();
  if (!storageKey) {
    return new Response("Missing video key.", { status: 400 });
  }

  const contentType = lmsVideoContentType(storageKey);

  if (isBlobStorageKey(storageKey)) {
    let blobResult;
    try {
      blobResult = await getLmsLessonVideoBlob(storageKey);
    } catch {
      return new Response("Video not found.", { status: 404 });
    }

    const totalSize = blobResult.blob.size;
    const rangeHeader = req.headers.get("range");
    if (rangeHeader && totalSize > 0) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
      if (!match) {
        return new Response("Invalid Range header.", { status: 416 });
      }
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2]
        ? Math.min(Number.parseInt(match[2], 10), totalSize - 1)
        : totalSize - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
        return new Response("Range Not Satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${totalSize}` },
        });
      }

      const reader = blobResult.stream.getReader();
      let position = 0;
      const rangedStream = new ReadableStream<Uint8Array>({
        async pull(controller) {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              controller.close();
              return;
            }
            const chunkStart = position;
            const chunkEnd = position + value.byteLength - 1;
            position += value.byteLength;
            if (chunkEnd < start) continue;
            if (chunkStart > end) {
              await reader.cancel();
              controller.close();
              return;
            }
            const sliceStart = Math.max(0, start - chunkStart);
            const sliceEnd = Math.min(value.byteLength, end - chunkStart + 1);
            controller.enqueue(value.subarray(sliceStart, sliceEnd));
            if (chunkEnd >= end) {
              await reader.cancel();
              controller.close();
            }
            return;
          }
        },
        cancel() {
          void reader.cancel();
        },
      });

      return new Response(rangedStream, {
        status: 206,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(end - start + 1),
          "Content-Range": `bytes ${start}-${end}/${totalSize}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }

    return new Response(blobResult.stream as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        ...(totalSize > 0 ? { "Content-Length": String(totalSize) } : {}),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  let filePath: string;
  try {
    filePath = getLmsLessonVideoLocalPath(storageKey);
  } catch {
    return new Response("Invalid video key.", { status: 400 });
  }

  let fileSize: number;
  try {
    const fileStat = await stat(filePath);
    fileSize = fileStat.size;
  } catch {
    return new Response("Video not found.", { status: 404 });
  }

  const rangeHeader = req.headers.get("range");
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
    if (!match) {
      return new Response("Invalid Range header.", { status: 416 });
    }

    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
      return new Response("Range Not Satisfiable", {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const chunkSize = end - start + 1;
    const nodeStream = createReadStream(filePath, { start, end });
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;

    return new Response(webStream, {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(chunkSize),
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  const nodeStream = createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;
  return new Response(webStream, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(fileSize),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
