package com.schooldb.mobile.family

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import java.text.NumberFormat
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private const val PAGE_W = 595
private const val PAGE_H = 842
private const val MARGIN_X = 36f
private const val CONTENT_W = PAGE_W - MARGIN_X * 2f

private val PdfInk = Color.rgb(15, 23, 42)
private val PdfSlate = Color.rgb(71, 85, 105)
private val PdfMuted = Color.rgb(100, 116, 139)
private val PdfBorder = Color.rgb(226, 232, 240)
private val PdfSurface = Color.rgb(248, 250, 252)
private val PdfTrack = Color.rgb(226, 232, 240)
private val PdfIndigo = Color.rgb(79, 70, 229)
private val PdfIndigoSoft = Color.rgb(238, 242, 255)
private val PdfGreen = Color.rgb(5, 150, 105)
private val PdfGreenSoft = Color.rgb(236, 253, 245)
private val PdfRed = Color.rgb(220, 38, 38)
private val PdfRedSoft = Color.rgb(254, 242, 242)
private val PdfAmber = Color.rgb(217, 119, 6)
private val PdfAmberSoft = Color.rgb(255, 251, 235)

private fun pdfPaint(
    color: Int,
    size: Float,
    bold: Boolean = false,
    align: Paint.Align = Paint.Align.LEFT,
): Paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    this.color = color
    textSize = size
    typeface = Typeface.create(Typeface.SANS_SERIF, if (bold) Typeface.BOLD else Typeface.NORMAL)
    textAlign = align
}

private fun fillPaint(color: Int): Paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    this.color = color
    style = Paint.Style.FILL
}

private fun strokePaint(color: Int, width: Float = 1f): Paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    this.color = color
    style = Paint.Style.STROKE
    strokeWidth = width
}

private fun pdfNumber(value: Double): String =
    if (value % 1.0 == 0.0) value.toInt().toString() else String.format(Locale.US, "%.1f", value)

private fun pdfCurrency(value: Double): String =
    NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN")).apply { maximumFractionDigits = 0 }.format(value)

private fun pdfDate(value: String): String =
    runCatching { OffsetDateTime.parse(value).format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)) }
        .getOrElse {
            runCatching { LocalDate.parse(value.take(10)).format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)) }
                .getOrDefault(value.take(10))
        }

private fun todayLabel(): String =
    LocalDate.now(ZoneId.of("Asia/Kolkata")).format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH))

private fun statusPalette(status: String): Pair<Int, Int> = when (status.uppercase(Locale.US)) {
    "PASS", "PAID", "PRESENT", "COMPLETED", "PROMOTED" -> PdfGreen to PdfGreenSoft
    "FAIL", "ABSENT", "OVERDUE" -> PdfRed to PdfRedSoft
    "PENDING", "EXEMPTED" -> PdfAmber to PdfAmberSoft
    else -> PdfIndigo to PdfIndigoSoft
}

private fun scorePalette(status: String, pct: Double?): Pair<Int, Int> = when {
    status.equals("FAIL", true) || status.equals("ABSENT", true) -> PdfRed to PdfRedSoft
    pct != null && pct >= 75.0 -> PdfGreen to PdfGreenSoft
    pct != null && pct >= 50.0 -> PdfIndigo to PdfIndigoSoft
    pct != null -> PdfAmber to PdfAmberSoft
    else -> PdfIndigo to PdfIndigoSoft
}

private fun fitText(text: String, paint: Paint, maxWidth: Float): String {
    if (paint.measureText(text) <= maxWidth) return text
    val ellipsis = "…"
    var end = text.length
    while (end > 1 && paint.measureText(text.substring(0, end) + ellipsis) > maxWidth) {
        end--
    }
    return text.substring(0, end).trimEnd() + ellipsis
}

private fun wrapLines(text: String, paint: Paint, maxWidth: Float, maxLines: Int = 5): List<String> {
    val words = text.trim().split(Regex("\\s+")).filter(String::isNotBlank)
    if (words.isEmpty()) return emptyList()
    val lines = mutableListOf<String>()
    var current = StringBuilder()
    for (word in words) {
        val candidate = if (current.isEmpty()) word else "$current $word"
        if (paint.measureText(candidate) <= maxWidth) {
            current = StringBuilder(candidate)
        } else {
            if (current.isNotEmpty()) lines.add(current.toString())
            if (lines.size >= maxLines) break
            current = StringBuilder(fitText(word, paint, maxWidth))
        }
    }
    if (current.isNotEmpty() && lines.size < maxLines) {
        lines.add(current.toString())
    }
    return lines
}

private fun drawPillRight(
    canvas: Canvas,
    rightX: Float,
    centerY: Float,
    text: String,
    textColor: Int,
    bgColor: Int,
    textSize: Float = 8.5f,
): Float {
    val p = pdfPaint(textColor, textSize, bold = true)
    val textW = p.measureText(text)
    val padX = 9f
    val pillW = textW + padX * 2f
    val pillH = textSize + 8f
    val rect = RectF(rightX - pillW, centerY - pillH / 2f, rightX, centerY + pillH / 2f)
    canvas.drawRoundRect(rect, pillH / 2f, pillH / 2f, fillPaint(bgColor))
    val baseline = centerY - (p.descent() + p.ascent()) / 2f
    canvas.drawText(text, rect.left + padX, baseline, p)
    return pillW
}

private fun drawHeaderBanner(
    canvas: Canvas,
    schoolName: String,
    badgeLabel: String,
    accentColor: Int,
    badgeBgColor: Int,
    title: String,
    subtitle: String,
): Float {
    // Top page accent bar
    canvas.drawRect(0f, 0f, PAGE_W.toFloat(), 5f, fillPaint(accentColor))

    val top = 22f
    val bottom = 104f
    val rect = RectF(MARGIN_X, top, PAGE_W - MARGIN_X, bottom)
    canvas.drawRoundRect(rect, 12f, 12f, fillPaint(PdfSurface))
    canvas.drawRoundRect(rect, 12f, 12f, strokePaint(PdfBorder, 1f))

    val badgeW = drawPillRight(
        canvas = canvas,
        rightX = rect.right - 16f,
        centerY = top + 28f,
        text = badgeLabel.uppercase(Locale.ENGLISH),
        textColor = accentColor,
        bgColor = badgeBgColor,
        textSize = 8f,
    )

    val schoolPaint = pdfPaint(PdfInk, 15.5f, bold = true)
    val maxSchoolW = CONTENT_W - 32f - badgeW - 12f
    canvas.drawText(
        fitText(schoolName.ifBlank { "SchoolDB" }.uppercase(Locale.ENGLISH), schoolPaint, maxSchoolW),
        rect.left + 16f,
        top + 33f,
        schoolPaint,
    )

    val titlePaint = pdfPaint(PdfInk, 12.5f, bold = true)
    canvas.drawText(fitText(title, titlePaint, CONTENT_W - 32f), rect.left + 16f, top + 56f, titlePaint)

    val subPaint = pdfPaint(PdfMuted, 9.5f)
    canvas.drawText(fitText(subtitle, subPaint, CONTENT_W - 32f), rect.left + 16f, top + 72f, subPaint)

    return bottom + 14f
}

private fun drawContinuationHeader(
    canvas: Canvas,
    schoolName: String,
    title: String,
    accentColor: Int,
): Float {
    canvas.drawRect(0f, 0f, PAGE_W.toFloat(), 5f, fillPaint(accentColor))
    val schoolPaint = pdfPaint(PdfInk, 12f, bold = true)
    val subPaint = pdfPaint(PdfMuted, 9.5f, align = Paint.Align.RIGHT)
    canvas.drawText(fitText(schoolName.ifBlank { "SchoolDB" }.uppercase(Locale.ENGLISH), schoolPaint, 300f), MARGIN_X, 34f, schoolPaint)
    canvas.drawText(fitText(title, subPaint, 210f), PAGE_W - MARGIN_X, 34f, subPaint)
    canvas.drawLine(MARGIN_X, 44f, PAGE_W - MARGIN_X, 44f, strokePaint(PdfBorder, 1f))
    return 58f
}

private fun drawInfoStrip(
    canvas: Canvas,
    top: Float,
    items: List<Pair<String, String>>,
): Float {
    if (items.isEmpty()) return top
    val height = 46f
    val rect = RectF(MARGIN_X, top, PAGE_W - MARGIN_X, top + height)
    canvas.drawRoundRect(rect, 10f, 10f, fillPaint(Color.WHITE))
    canvas.drawRoundRect(rect, 10f, 10f, strokePaint(PdfBorder, 1f))

    val colW = CONTENT_W / items.size
    val labelPaint = pdfPaint(PdfMuted, 7.5f, bold = true)
    val valuePaint = pdfPaint(PdfInk, 10.5f, bold = true)

    items.forEachIndexed { index, (label, value) ->
        val x = rect.left + colW * index
        if (index > 0) {
            canvas.drawLine(x, top + 9f, x, top + height - 9f, strokePaint(PdfBorder, 0.8f))
        }
        canvas.drawText(label.uppercase(Locale.ENGLISH), x + 12f, top + 17f, labelPaint)
        canvas.drawText(fitText(value.ifBlank { "—" }, valuePaint, colW - 22f), x + 12f, top + 34f, valuePaint)
    }
    return top + height + 14f
}

private fun drawKpiCard(
    canvas: Canvas,
    left: Float,
    top: Float,
    right: Float,
    bottom: Float,
    accent: Int,
    label: String,
    value: String,
    subtitle: String,
) {
    val rect = RectF(left, top, right, bottom)
    canvas.drawRoundRect(rect, 10f, 10f, fillPaint(Color.WHITE))
    canvas.drawRoundRect(rect, 10f, 10f, strokePaint(PdfBorder, 1f))

    // Top accent bar inset cleanly inside the rounded corners
    val bar = RectF(left + 10f, top, right - 10f, top + 3f)
    canvas.drawRoundRect(bar, 1.5f, 1.5f, fillPaint(accent))

    val maxW = right - left - 22f
    val labelPaint = pdfPaint(PdfMuted, 7.5f, bold = true)
    val valuePaint = pdfPaint(accent, 15.5f, bold = true)
    val subPaint = pdfPaint(PdfSlate, 8.5f)

    canvas.drawText(fitText(label.uppercase(Locale.ENGLISH), labelPaint, maxW), left + 11f, top + 19f, labelPaint)
    canvas.drawText(fitText(value, valuePaint, maxW), left + 11f, top + 40f, valuePaint)
    canvas.drawText(fitText(subtitle, subPaint, maxW), left + 11f, top + 54f, subPaint)
}

private fun drawSignatures(canvas: Canvas, topY: Float, labels: List<String>) {
    val gap = 36f
    val totalGap = gap * (labels.size - 1).coerceAtLeast(0)
    val lineW = ((CONTENT_W - totalGap) / labels.size.coerceAtLeast(1)).coerceAtMost(180f)
    val labelPaint = pdfPaint(PdfMuted, 8.5f, align = Paint.Align.CENTER)

    if (labels.size == 1) {
        val right = PAGE_W - MARGIN_X
        val left = right - lineW
        canvas.drawLine(left, topY, right, topY, strokePaint(PdfBorder, 1f))
        canvas.drawText(labels[0], (left + right) / 2f, topY + 14f, labelPaint)
        return
    }
    labels.forEachIndexed { index, label ->
        val left = when (index) {
            0 -> MARGIN_X
            labels.lastIndex -> PAGE_W - MARGIN_X - lineW
            else -> MARGIN_X + (CONTENT_W - lineW) / 2f
        }
        val right = left + lineW
        canvas.drawLine(left, topY, right, topY, strokePaint(PdfBorder, 1f))
        canvas.drawText(label, (left + right) / 2f, topY + 14f, labelPaint)
    }
}

private fun drawFooter(canvas: Canvas, pageNum: Int, generatedDate: String) {
    val lineY = PAGE_H - 42f
    canvas.drawLine(MARGIN_X, lineY, PAGE_W - MARGIN_X, lineY, strokePaint(PdfBorder, 0.8f))
    val leftPaint = pdfPaint(PdfMuted, 8.5f)
    val rightPaint = pdfPaint(PdfMuted, 8.5f, align = Paint.Align.RIGHT)
    canvas.drawText("Generated securely by SchoolDB · $generatedDate", MARGIN_X, lineY + 16f, leftPaint)
    canvas.drawText("Page $pageNum", PAGE_W - MARGIN_X, lineY + 16f, rightPaint)
}

internal fun writeResultPdf(
    context: Context,
    uri: Uri,
    schoolName: String,
    student: FamilyStudent?,
    studentName: String,
    result: FamilyResult,
    brandColor: Int = PdfIndigo,
): Boolean = runCatching {
    val PdfIndigo = brandColor
    val PdfIndigoSoft = Color.rgb((Color.red(brandColor) * .12 + 255 * .88).toInt(), (Color.green(brandColor) * .12 + 255 * .88).toInt(), (Color.blue(brandColor) * .12 + 255 * .88).toInt())
    val document = PdfDocument()
    val generatedOn = todayLabel()
    val (statusFg, statusBg) = statusPalette(result.status)
    var pageNum = 1
    var page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_W, PAGE_H, pageNum).create())
    var canvas = page.canvas

    val dateSpan = "${pdfDate(result.startDate)} – ${pdfDate(result.endDate)}"
    var y = drawHeaderBanner(
        canvas = canvas,
        schoolName = schoolName,
        badgeLabel = "Exam Report Card",
        accentColor = PdfIndigo,
        badgeBgColor = PdfIndigoSoft,
        title = result.name,
        subtitle = "Examination period · $dateSpan",
    )

    val classSection = listOfNotNull(
        student?.className?.let { "Class $it" },
        student?.sectionName?.let { "Sec $it" },
    ).joinToString(" · ")
    val studentMeta = buildList {
        add("Student" to studentName)
        if (classSection.isNotBlank()) add("Class" to classSection)
        student?.rollNo?.let { add("Roll No." to it.toString()) }
        student?.admissionNo?.takeIf(String::isNotBlank)?.let { add("Admission No." to it) }
    }
    y = drawInfoStrip(canvas, y, studentMeta)

    // KPI row (3 cards)
    val gap = 10f
    val cardW = (CONTENT_W - gap * 2f) / 3f
    val cardH = 64f
    val passedCount = result.subjects.count { it.status.equals("PASS", true) }
    val failedCount = result.subjects.count { it.status.equals("FAIL", true) || it.status.equals("ABSENT", true) }

    drawKpiCard(
        canvas = canvas,
        left = MARGIN_X,
        top = y,
        right = MARGIN_X + cardW,
        bottom = y + cardH,
        accent = statusFg,
        label = "Overall Score",
        value = if (result.maximum > 0) "${pdfNumber(result.percentage)}%" else "—",
        subtitle = if (result.status.isNotBlank()) "Result · ${familyReadable(result.status)}" else "Overall performance",
    )
    drawKpiCard(
        canvas = canvas,
        left = MARGIN_X + cardW + gap,
        top = y,
        right = MARGIN_X + cardW * 2f + gap,
        bottom = y + cardH,
        accent = PdfIndigo,
        label = "Total Marks",
        value = if (result.maximum > 0) "${pdfNumber(result.obtained)} / ${pdfNumber(result.maximum)}" else "Graded",
        subtitle = "Aggregate marks scored",
    )
    drawKpiCard(
        canvas = canvas,
        left = MARGIN_X + (cardW + gap) * 2f,
        top = y,
        right = PAGE_W - MARGIN_X,
        bottom = y + cardH,
        accent = if (failedCount > 0) PdfAmber else PdfGreen,
        label = "Subjects",
        value = "${result.subjects.size}",
        subtitle = if (failedCount > 0) "$passedCount passed · $failedCount review" else "$passedCount passed",
    )
    y += cardH + 12f

    // Overall progress bar
    val trackRect = RectF(MARGIN_X, y, PAGE_W - MARGIN_X, y + 6f)
    canvas.drawRoundRect(trackRect, 3f, 3f, fillPaint(PdfTrack))
    val fillFrac = (result.percentage / 100.0).coerceIn(0.0, 1.0).toFloat()
    if (fillFrac > 0f) {
        val fillRect = RectF(MARGIN_X, y, MARGIN_X + CONTENT_W * fillFrac, y + 6f)
        canvas.drawRoundRect(fillRect, 3f, 3f, fillPaint(statusFg))
    }
    y += 22f

    // Section heading
    val sectionTitle = pdfPaint(PdfInk, 11.5f, bold = true)
    canvas.drawText("Subject-wise Performance", MARGIN_X, y, sectionTitle)
    if (result.status.isNotBlank()) {
        drawPillRight(canvas, PAGE_W - MARGIN_X, y - 4f, familyReadable(result.status).uppercase(Locale.ENGLISH), statusFg, statusBg, 8f)
    }
    y += 12f

    fun drawSubjectTableHeader(c: Canvas, topY: Float): Float {
        val h = 26f
        val rect = RectF(MARGIN_X, topY, PAGE_W - MARGIN_X, topY + h)
        c.drawRoundRect(rect, 7f, 7f, fillPaint(PdfIndigoSoft))
        val hdr = pdfPaint(PdfIndigo, 8f, bold = true)
        val hdrRight = pdfPaint(PdfIndigo, 8f, bold = true, align = Paint.Align.RIGHT)
        c.drawText("SUBJECT", MARGIN_X + 12f, topY + 16f, hdr)
        c.drawText("MARKS / GRADE", PAGE_W - MARGIN_X - 165f, topY + 16f, hdrRight)
        c.drawText("PERCENT", PAGE_W - MARGIN_X - 96f, topY + 16f, hdrRight)
        c.drawText("STATUS", PAGE_W - MARGIN_X - 12f, topY + 16f, hdrRight)
        return topY + h + 2f
    }

    y = drawSubjectTableHeader(canvas, y)
    val rowH = 26f
    val maxY = PAGE_H - 96f
    val subjPaint = pdfPaint(PdfInk, 10f, bold = true)
    val scorePaint = pdfPaint(PdfInk, 10f, bold = true, align = Paint.Align.RIGHT)
    val pctPaint = pdfPaint(PdfSlate, 9.5f, align = Paint.Align.RIGHT)

    result.subjects.forEachIndexed { index, subject ->
        if (y + rowH > maxY) {
            drawFooter(canvas, pageNum, generatedOn)
            document.finishPage(page)
            pageNum++
            page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_W, PAGE_H, pageNum).create())
            canvas = page.canvas
            y = drawContinuationHeader(canvas, schoolName, result.name, PdfIndigo)
            y = drawSubjectTableHeader(canvas, y)
        }
        if (index % 2 == 1) {
            canvas.drawRect(MARGIN_X, y, PAGE_W - MARGIN_X, y + rowH, fillPaint(PdfSurface))
        }
        val midY = y + rowH / 2f
        val baseline = midY + 3.5f

        val scoreLabel = when {
            subject.assessmentType == "GRADE" -> subject.grade ?: familyReadable(subject.status)
            subject.marksObtained == null -> familyReadable(subject.status)
            else -> "${pdfNumber(subject.marksObtained)} / ${pdfNumber(subject.maxMarks)}"
        }
        val pct = if (subject.marksObtained != null && subject.maxMarks > 0) {
            (subject.marksObtained / subject.maxMarks) * 100.0
        } else null
        val (pillFg, pillBg) = scorePalette(subject.status, pct)

        canvas.drawText(fitText(subject.subjectName, subjPaint, 240f), MARGIN_X + 12f, baseline, subjPaint)
        canvas.drawText(scoreLabel, PAGE_W - MARGIN_X - 165f, baseline, scorePaint)
        canvas.drawText(pct?.let { "${pdfNumber(it)}%" } ?: "—", PAGE_W - MARGIN_X - 96f, baseline, pctPaint)
        drawPillRight(
            canvas = canvas,
            rightX = PAGE_W - MARGIN_X - 10f,
            centerY = midY,
            text = familyReadable(subject.status).uppercase(Locale.ENGLISH),
            textColor = pillFg,
            bgColor = pillBg,
            textSize = 7.5f,
        )

        y += rowH
        canvas.drawLine(MARGIN_X, y, PAGE_W - MARGIN_X, y, strokePaint(PdfBorder, 0.6f))
    }

    // Signatures near bottom of final page
    val sigY = (y + 52f).coerceAtLeast(PAGE_H - 92f)
    if (sigY + 24f <= PAGE_H - 46f) {
        drawSignatures(canvas, sigY, listOf("Class Teacher", "Principal / Authorized Signatory"))
    }
    drawFooter(canvas, pageNum, generatedOn)
    document.finishPage(page)

    context.contentResolver.openOutputStream(uri)?.use(document::writeTo)
        ?: error("Unable to open report destination")
    document.close()
}.isSuccess

internal fun writeYearlyPerformancePdf(
    context: Context,
    uri: Uri,
    schoolName: String,
    studentName: String,
    admissionNo: String?,
    report: FamilyYearlyPerformance,
    brandColor: Int = PdfIndigo,
): Boolean = runCatching {
    val PdfIndigo = brandColor
    val PdfIndigoSoft = Color.rgb((Color.red(brandColor) * .12 + 255 * .88).toInt(), (Color.green(brandColor) * .12 + 255 * .88).toInt(), (Color.blue(brandColor) * .12 + 255 * .88).toInt())
    val document = PdfDocument()
    val generatedOn = todayLabel()
    val (statusFg, statusBg) = statusPalette(report.status)
    var pageNum = 1
    var page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_W, PAGE_H, pageNum).create())
    var canvas = page.canvas

    var y = drawHeaderBanner(
        canvas = canvas,
        schoolName = schoolName,
        badgeLabel = "Annual Report Card",
        accentColor = PdfIndigo,
        badgeBgColor = PdfIndigoSoft,
        title = "Yearly Academic Performance",
        subtitle = "Academic Year ${report.academicYearName}",
    )

    val studentMeta = buildList {
        add("Student" to studentName)
        add("Class" to listOf(report.className, report.sectionName).filter(String::isNotBlank).joinToString(" · "))
        report.rollNo?.let { add("Roll No." to it.toString()) }
        admissionNo?.takeIf(String::isNotBlank)?.let { add("Admission No." to it) }
    }
    y = drawInfoStrip(canvas, y, studentMeta)

    val gap = 10f
    val cardW = (CONTENT_W - gap * 2f) / 3f
    val cardH = 64f
    val calcLabel = when (report.calculationMethod) {
        "WEIGHTED_EXAMS" -> "Weighted Score"
        "TOTAL_MARKS" -> "Annual Marks"
        else -> "Annual Average"
    }
    drawKpiCard(
        canvas = canvas,
        left = MARGIN_X,
        top = y,
        right = MARGIN_X + cardW,
        bottom = y + cardH,
        accent = statusFg,
        label = calcLabel,
        value = report.percentage?.let { "${pdfNumber(it)}%" } ?: "—",
        subtitle = if (report.maximum > 0) "${pdfNumber(report.obtained)} / ${pdfNumber(report.maximum)} marks" else "Grade ${report.grade}",
    )
    drawKpiCard(
        canvas = canvas,
        left = MARGIN_X + cardW + gap,
        top = y,
        right = MARGIN_X + cardW * 2f + gap,
        bottom = y + cardH,
        accent = PdfIndigo,
        label = "Overall Grade",
        value = report.grade.ifBlank { "—" },
        subtitle = "${report.passedSubjects} passed · ${report.failedSubjects} failed",
    )
    drawKpiCard(
        canvas = canvas,
        left = MARGIN_X + (cardW + gap) * 2f,
        top = y,
        right = PAGE_W - MARGIN_X,
        bottom = y + cardH,
        accent = PdfGreen,
        label = "Attendance",
        value = report.attendancePercentage?.let { "${pdfNumber(it)}%" } ?: "—",
        subtitle = "Annual attendance rate",
    )
    y += cardH + 18f

    val sectionTitle = pdfPaint(PdfInk, 11.5f, bold = true)
    canvas.drawText("Annual Subject Summary", MARGIN_X, y, sectionTitle)
    if (report.status.isNotBlank()) {
        drawPillRight(canvas, PAGE_W - MARGIN_X, y - 4f, familyReadable(report.status).uppercase(Locale.ENGLISH), statusFg, statusBg, 8f)
    }
    y += 12f

    fun drawYearlyTableHeader(c: Canvas, topY: Float): Float {
        val h = 26f
        val rect = RectF(MARGIN_X, topY, PAGE_W - MARGIN_X, topY + h)
        c.drawRoundRect(rect, 7f, 7f, fillPaint(PdfIndigoSoft))
        val hdr = pdfPaint(PdfIndigo, 8f, bold = true)
        val hdrRight = pdfPaint(PdfIndigo, 8f, bold = true, align = Paint.Align.RIGHT)
        c.drawText("SUBJECT", MARGIN_X + 12f, topY + 16f, hdr)
        c.drawText("YEAR AVG.", PAGE_W - MARGIN_X - 165f, topY + 16f, hdrRight)
        c.drawText("GRADE", PAGE_W - MARGIN_X - 102f, topY + 16f, hdrRight)
        c.drawText("STATUS", PAGE_W - MARGIN_X - 12f, topY + 16f, hdrRight)
        return topY + h + 2f
    }

    y = drawYearlyTableHeader(canvas, y)
    val rowH = 26f
    val maxY = PAGE_H - 96f
    val subjPaint = pdfPaint(PdfInk, 10f, bold = true)
    val valPaint = pdfPaint(PdfInk, 10f, bold = true, align = Paint.Align.RIGHT)
    val gradePaint = pdfPaint(PdfSlate, 9.5f, bold = true, align = Paint.Align.RIGHT)

    report.subjects.forEachIndexed { index, subject ->
        if (y + rowH > maxY) {
            drawFooter(canvas, pageNum, generatedOn)
            document.finishPage(page)
            pageNum++
            page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_W, PAGE_H, pageNum).create())
            canvas = page.canvas
            y = drawContinuationHeader(canvas, schoolName, "Annual Report · ${report.academicYearName}", PdfIndigo)
            y = drawYearlyTableHeader(canvas, y)
        }
        if (index % 2 == 1) {
            canvas.drawRect(MARGIN_X, y, PAGE_W - MARGIN_X, y + rowH, fillPaint(PdfSurface))
        }
        val midY = y + rowH / 2f
        val baseline = midY + 3.5f
        val (pillFg, pillBg) = scorePalette(subject.status, subject.percentage)

        canvas.drawText(fitText(subject.name, subjPaint, 240f), MARGIN_X + 12f, baseline, subjPaint)
        canvas.drawText(subject.percentage?.let { "${pdfNumber(it)}%" } ?: "—", PAGE_W - MARGIN_X - 165f, baseline, valPaint)
        canvas.drawText(subject.grade.ifBlank { "—" }, PAGE_W - MARGIN_X - 102f, baseline, gradePaint)
        drawPillRight(
            canvas = canvas,
            rightX = PAGE_W - MARGIN_X - 10f,
            centerY = midY,
            text = familyReadable(subject.status).uppercase(Locale.ENGLISH),
            textColor = pillFg,
            bgColor = pillBg,
            textSize = 7.5f,
        )

        y += rowH
        canvas.drawLine(MARGIN_X, y, PAGE_W - MARGIN_X, y, strokePaint(PdfBorder, 0.6f))
    }

    if (report.observation.isNotBlank()) {
        val obsPaint = pdfPaint(PdfSlate, 9.5f)
        val lines = wrapLines(report.observation, obsPaint, CONTENT_W - 32f, maxLines = 4)
        val boxH = 30f + lines.size * 14f
        if (y + 16f + boxH > PAGE_H - 98f) {
            drawFooter(canvas, pageNum, generatedOn)
            document.finishPage(page)
            pageNum++
            page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_W, PAGE_H, pageNum).create())
            canvas = page.canvas
            y = drawContinuationHeader(canvas, schoolName, "Annual Report · ${report.academicYearName}", PdfIndigo)
        } else {
            y += 16f
        }
        val box = RectF(MARGIN_X, y, PAGE_W - MARGIN_X, y + boxH)
        canvas.drawRoundRect(box, 10f, 10f, fillPaint(PdfAmberSoft))
        canvas.drawRoundRect(box, 10f, 10f, strokePaint(Color.rgb(253, 230, 138), 1f))
        canvas.drawRoundRect(RectF(MARGIN_X, y + 6f, MARGIN_X + 3.5f, y + boxH - 6f), 2f, 2f, fillPaint(PdfAmber))
        canvas.drawText("ACADEMIC OBSERVATION", MARGIN_X + 14f, y + 17f, pdfPaint(PdfAmber, 8f, bold = true))
        lines.forEachIndexed { idx, line ->
            canvas.drawText(line, MARGIN_X + 14f, y + 32f + idx * 14f, obsPaint)
        }
        y += boxH
    }

    val sigY = (y + 44f).coerceAtLeast(PAGE_H - 92f)
    if (sigY + 24f <= PAGE_H - 46f) {
        drawSignatures(canvas, sigY, listOf("Class Teacher", "Principal / Authorized Signatory"))
    }
    drawFooter(canvas, pageNum, generatedOn)
    document.finishPage(page)

    context.contentResolver.openOutputStream(uri)?.use(document::writeTo)
        ?: error("Unable to open report destination")
    document.close()
}.isSuccess

internal fun writeReceiptPdf(
    context: Context,
    uri: Uri,
    schoolName: String,
    studentName: String,
    payment: FamilyFeePayment,
    brandColor: Int = PdfIndigo,
): Boolean = runCatching {
    val PdfIndigo = brandColor
    val PdfIndigoSoft = Color.rgb((Color.red(brandColor) * .12 + 255 * .88).toInt(), (Color.green(brandColor) * .12 + 255 * .88).toInt(), (Color.blue(brandColor) * .12 + 255 * .88).toInt())
    val document = PdfDocument()
    val generatedOn = todayLabel()
    val page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_W, PAGE_H, 1).create())
    val canvas = page.canvas

    val receiptRef = payment.receiptNo ?: payment.id
    var y = drawHeaderBanner(
        canvas = canvas,
        schoolName = schoolName,
        badgeLabel = "Fee Payment Receipt",
        accentColor = PdfIndigo,
        badgeBgColor = PdfIndigoSoft,
        title = "Official Payment Acknowledgement",
        subtitle = "Receipt No. $receiptRef · Dated ${pdfDate(payment.paymentDate)}",
    )

    // Hero amount received card
    val heroH = 74f
    val hero = RectF(MARGIN_X, y, PAGE_W - MARGIN_X, y + heroH)
    canvas.drawRoundRect(hero, 12f, 12f, fillPaint(PdfGreenSoft))
    canvas.drawRoundRect(hero, 12f, 12f, strokePaint(Color.rgb(167, 243, 208), 1f))
    canvas.drawText("AMOUNT RECEIVED", hero.left + 16f, hero.top + 24f, pdfPaint(PdfGreen, 8.5f, bold = true))
    canvas.drawText(pdfCurrency(payment.amount), hero.left + 16f, hero.top + 54f, pdfPaint(PdfInk, 24f, bold = true))
    drawPillRight(canvas, hero.right - 16f, hero.centerY(), "PAID · CONFIRMED", PdfGreen, Color.WHITE, 8.5f)
    y += heroH + 20f

    // Structured payment details table
    canvas.drawText("Payment Details", MARGIN_X, y, pdfPaint(PdfInk, 11.5f, bold = true))
    y += 12f

    val rows = listOf(
        "Receipt Number" to receiptRef,
        "Student Name" to studentName,
        "Payment Date" to pdfDate(payment.paymentDate),
        "Payment Mode" to payment.paymentMode.replace('_', ' '),
        "Amount Paid" to pdfCurrency(payment.amount),
        "Payment Status" to "Confirmed",
    )
    val rowH = 34f
    val tableRect = RectF(MARGIN_X, y, PAGE_W - MARGIN_X, y + rowH * rows.size)
    canvas.drawRoundRect(tableRect, 10f, 10f, fillPaint(Color.WHITE))
    canvas.drawRoundRect(tableRect, 10f, 10f, strokePaint(PdfBorder, 1f))

    val keyPaint = pdfPaint(PdfMuted, 9.5f, bold = true)
    val valPaint = pdfPaint(PdfInk, 10.5f, bold = true, align = Paint.Align.RIGHT)

    rows.forEachIndexed { index, (k, v) ->
        val rowTop = y + rowH * index
        if (index % 2 == 1) {
            val inset = if (index == rows.lastIndex) 1f else 0f
            canvas.drawRect(MARGIN_X + 1f, rowTop, PAGE_W - MARGIN_X - 1f, rowTop + rowH - inset, fillPaint(PdfSurface))
        }
        val baseline = rowTop + rowH / 2f + 3.5f
        canvas.drawText(k, MARGIN_X + 16f, baseline, keyPaint)
        canvas.drawText(fitText(v, valPaint, 300f), PAGE_W - MARGIN_X - 16f, baseline, valPaint)
        if (index < rows.lastIndex) {
            canvas.drawLine(MARGIN_X, rowTop + rowH, PAGE_W - MARGIN_X, rowTop + rowH, strokePaint(PdfBorder, 0.7f))
        }
    }
    y += rowH * rows.size + 28f

    canvas.drawText(
        "This is a computer-generated receipt issued by ${schoolName.ifBlank { "SchoolDB" }} and does not require a physical stamp.",
        MARGIN_X,
        y,
        pdfPaint(PdfMuted, 8.5f),
    )

    drawSignatures(canvas, PAGE_H - 96f, listOf("Authorized Signatory"))
    drawFooter(canvas, 1, generatedOn)
    document.finishPage(page)

    context.contentResolver.openOutputStream(uri)?.use(document::writeTo)
        ?: error("Unable to open receipt destination")
    document.close()
}.isSuccess
