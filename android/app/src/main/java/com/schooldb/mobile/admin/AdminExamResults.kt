package com.schooldb.mobile.admin

import org.json.JSONObject

internal data class AdminExamSubject(
    val id: String, val name: String, val assessmentType: String,
    val obtained: Double?, val maximum: Double, val grade: String?,
    val status: String, val remarks: String?,
)

internal data class AdminExamResult(
    val id: String, val name: String, val obtained: Double, val maximum: Double,
    val percentage: Double?, val status: String, val subjects: List<AdminExamSubject>,
)

internal fun parseAdminExamResults(report: JSONObject): List<AdminExamResult> {
    val subjectsByExam = mutableMapOf<String, MutableList<AdminExamSubject>>()
    val subjects = report.optJSONArray("subjects")
    for (index in 0 until (subjects?.length() ?: 0)) {
        val subject = subjects!!.getJSONObject(index)
        val results = subject.optJSONArray("results")
        for (resultIndex in 0 until (results?.length() ?: 0)) {
            val result = results!!.getJSONObject(resultIndex)
            val examId = result.optString("examId")
            if (examId.isBlank()) continue
            subjectsByExam.getOrPut(examId) { mutableListOf() }.add(AdminExamSubject(
                id = subject.getString("id"), name = subject.optString("name"),
                assessmentType = result.optString("assessmentType", "MARKS"),
                obtained = result.nullableNumber("marksObtained"), maximum = result.optDouble("maxMarks", 0.0),
                grade = result.optionalResultText("grade"), status = result.optString("status", "PENDING"),
                remarks = result.optionalResultText("remarks"),
            ))
        }
    }
    val exams = report.optJSONArray("exams") ?: return emptyList()
    return (0 until exams.length()).map { index ->
        val exam = exams.getJSONObject(index)
        val id = exam.getString("id")
        AdminExamResult(id, exam.optString("name"), exam.optDouble("obtained", 0.0),
            exam.optDouble("maximum", 0.0), exam.nullableNumber("percentage"),
            exam.optString("status", "PENDING"), subjectsByExam[id].orEmpty())
    }
}

private fun JSONObject.nullableNumber(key: String): Double? =
    if (isNull(key)) null else optDouble(key).takeIf { it.isFinite() }

private fun JSONObject.optionalResultText(key: String): String? =
    if (isNull(key)) null else optString(key).takeIf(String::isNotBlank)
