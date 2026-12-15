CREATE TABLE "HomeworkAttachment" (
    "homeworkId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "contents" BYTEA NOT NULL,

    CONSTRAINT "HomeworkAttachment_pkey" PRIMARY KEY ("homeworkId"),
    CONSTRAINT "HomeworkAttachment_homeworkId_fkey" FOREIGN KEY ("homeworkId")
      REFERENCES "Homework"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
