package com.schooldb.mobile.family

import android.net.Uri
import com.schooldb.mobile.BuildConfig
import com.schooldb.mobile.network.AuthenticatedApiClient
import org.json.JSONArray
import org.json.JSONObject

class LmsRepository(
    private val api: AuthenticatedApiClient = AuthenticatedApiClient(),
) {
    suspend fun listCourses(studentId: String, forceRefresh: Boolean = false): List<LmsCourseCard> {
        val response = api.get(
            path = "api/v1/my/lms/$studentId/courses",
            cacheTtlMillis = 60_000L,
            forceRefresh = forceRefresh,
        )
        val data = response.optJSONObject("data") ?: response
        val items = data.optJSONArray("items") ?: JSONArray()
        return buildList(items.length()) {
            for (index in 0 until items.length()) {
                val obj = items.optJSONObject(index) ?: continue
                add(
                    LmsCourseCard(
                        id = obj.optString("id"),
                        title = obj.optString("title"),
                        description = obj.optNullableString("description"),
                        publishedAt = obj.optNullableString("publishedAt"),
                        subjectName = obj.optString("subjectName", "General"),
                        teacherName = obj.optNullableString("teacherName"),
                        moduleCount = obj.optInt("moduleCount", 0),
                        lessonCount = obj.optInt("lessonCount", 0),
                        completedCount = obj.optInt("completedCount", 0),
                        progressPercent = obj.optInt("progressPercent", 0),
                    ),
                )
            }
        }
    }

    suspend fun getCourseDetail(
        studentId: String,
        courseId: String,
        forceRefresh: Boolean = false,
    ): LmsCourseDetail {
        val response = api.get(
            path = "api/v1/my/lms/$studentId/courses/$courseId",
            cacheTtlMillis = 30_000L,
            forceRefresh = forceRefresh,
        )
        val data = response.optJSONObject("data") ?: response
        return parseCourseDetail(data)
    }

    suspend fun toggleLessonProgress(
        studentId: String,
        lessonId: String,
        completed: Boolean,
    ): Boolean {
        val body = JSONObject()
            .put("lessonId", lessonId)
            .put("completed", completed)
        val response = api.post("api/v1/my/lms/$studentId/progress", body)
        val data = response.optJSONObject("data") ?: response
        return data.optBoolean("completed", completed)
    }

    suspend fun submitAssignment(
        studentId: String,
        assignmentId: String,
        content: String,
        attachmentUrl: String? = null,
        attachmentName: String? = null,
    ): LmsSubmissionItem {
        val body = JSONObject().apply {
            if (content.isNotBlank()) put("content", content.trim())
            if (!attachmentUrl.isNullOrBlank()) put("attachmentUrl", attachmentUrl.trim())
            if (!attachmentName.isNullOrBlank()) put("attachmentName", attachmentName.trim())
        }
        val response = api.post(
            "api/v1/my/lms/$studentId/assignments/$assignmentId/submit",
            body,
        )
        val data = response.optJSONObject("data") ?: response
        return parseSubmission(data)
    }

    suspend fun startQuizAttempt(
        studentId: String,
        quizId: String,
    ): LmsQuizInProgressAttempt {
        val response = api.post(
            "api/v1/my/lms/$studentId/quizzes/$quizId/start",
            JSONObject(),
        )
        val data = response.optJSONObject("data") ?: response
        return LmsQuizInProgressAttempt(
            id = data.optString("id"),
            startedAt = data.optString("startedAt"),
            expiresAt = data.optNullableString("expiresAt"),
        )
    }

    suspend fun submitQuizAttempt(
        studentId: String,
        quizId: String,
        answers: Map<String, Int>,
        startedAtIso: String?,
    ): LmsQuizAttemptResult {
        val answersJson = JSONObject()
        answers.forEach { (questionId, optionIndex) ->
            answersJson.put(questionId, optionIndex)
        }
        val body = JSONObject().apply {
            put("answers", answersJson)
            if (!startedAtIso.isNullOrBlank()) put("startedAt", startedAtIso)
        }
        val response = api.post(
            "api/v1/my/lms/$studentId/quizzes/$quizId/attempt",
            body,
        )
        val data = response.optJSONObject("data") ?: response
        return LmsQuizAttemptResult(
            id = data.optString("id"),
            quizId = data.optString("quizId", quizId),
            score = data.optInt("score", 0),
            maxScore = data.optInt("maxScore", 0),
            percentage = data.optInt("percentage", 0),
            passed = data.optBoolean("passed", false),
            submittedAt = data.optString("submittedAt"),
            review = parseReviewList(data.optJSONArray("review")) ?: emptyList(),
        )
    }

    suspend fun getSignedBunnyEmbedUrl(libraryId: String, videoId: String): String? {
        val query = "api/v1/lms/media/videos?bunnyEmbed=1&libraryId=${Uri.encode(libraryId)}&videoId=${Uri.encode(videoId)}"
        val response = api.get(path = query, cacheTtlMillis = 0L, forceRefresh = true)
        val data = response.optJSONObject("data") ?: response
        return data.optNullableString("embedUrl")
    }

    fun resolveMediaUrl(rawUrl: String): String {
        val trimmed = rawUrl.trim()
        if (trimmed.startsWith("http://", ignoreCase = true) || trimmed.startsWith("https://", ignoreCase = true)) {
            return trimmed
        }
        val base = BuildConfig.API_BASE_URL.trimEnd('/')
        return "$base/${trimmed.trimStart('/')}"
    }

    private fun parseCourseDetail(obj: JSONObject): LmsCourseDetail {
        val modulesArray = obj.optJSONArray("modules") ?: JSONArray()
        val modules = buildList(modulesArray.length()) {
            for (i in 0 until modulesArray.length()) {
                val modObj = modulesArray.optJSONObject(i) ?: continue
                val lessonsArray = modObj.optJSONArray("lessons") ?: JSONArray()
                val lessons = buildList(lessonsArray.length()) {
                    for (j in 0 until lessonsArray.length()) {
                        val lObj = lessonsArray.optJSONObject(j) ?: continue
                        add(
                            LmsLessonItem(
                                id = lObj.optString("id"),
                                moduleId = lObj.optString("moduleId"),
                                title = lObj.optString("title"),
                                type = lObj.optString("type", "ARTICLE"),
                                content = lObj.optNullableString("content"),
                                videoUrl = lObj.optNullableString("videoUrl"),
                                hlsUrl = lObj.optNullableString("hlsUrl"),
                                allowExternalVideoLink = lObj.optBoolean("allowExternalVideoLink", false),
                                resourceUrl = lObj.optNullableString("resourceUrl"),
                                resourceLabel = lObj.optNullableString("resourceLabel"),
                                durationMinutes = lObj.optNullableInt("durationMinutes"),
                                displayOrder = lObj.optInt("displayOrder", j),
                                completed = lObj.optBoolean("completed", false),
                                completedAt = lObj.optNullableString("completedAt"),
                            ),
                        )
                    }
                }
                add(
                    LmsModuleItem(
                        id = modObj.optString("id"),
                        courseId = modObj.optString("courseId"),
                        title = modObj.optString("title"),
                        description = modObj.optNullableString("description"),
                        displayOrder = modObj.optInt("displayOrder", i),
                        lessons = lessons,
                    ),
                )
            }
        }

        val assignmentsArray = obj.optJSONArray("assignments") ?: JSONArray()
        val assignments = buildList(assignmentsArray.length()) {
            for (i in 0 until assignmentsArray.length()) {
                val aObj = assignmentsArray.optJSONObject(i) ?: continue
                val subObj = aObj.optJSONObject("submission")
                add(
                    LmsAssignmentItem(
                        id = aObj.optString("id"),
                        courseId = aObj.optString("courseId"),
                        title = aObj.optString("title"),
                        instructions = aObj.optNullableString("instructions"),
                        dueAt = aObj.optNullableString("dueAt"),
                        maxScore = aObj.optInt("maxScore", 100),
                        allowLateSubmissions = aObj.optBoolean("allowLateSubmissions", false),
                        submission = subObj?.let(::parseSubmission),
                    ),
                )
            }
        }

        val quizzesArray = obj.optJSONArray("quizzes") ?: JSONArray()
        val quizzes = buildList(quizzesArray.length()) {
            for (i in 0 until quizzesArray.length()) {
                val qObj = quizzesArray.optJSONObject(i) ?: continue
                val bestObj = qObj.optJSONObject("bestAttempt")
                val questionsArray = qObj.optJSONArray("questions") ?: JSONArray()
                val questions = buildList(questionsArray.length()) {
                    for (j in 0 until questionsArray.length()) {
                        val qq = questionsArray.optJSONObject(j) ?: continue
                        val optionsArray = qq.optJSONArray("options") ?: JSONArray()
                        val options = buildList(optionsArray.length()) {
                            for (k in 0 until optionsArray.length()) {
                                add(optionsArray.optString(k))
                            }
                        }
                        add(
                            LmsQuizQuestionItem(
                                id = qq.optString("id"),
                                prompt = qq.optString("prompt"),
                                type = qq.optString("type", "MCQ"),
                                options = options,
                                marks = qq.optInt("marks", 1),
                                displayOrder = qq.optInt("displayOrder", j),
                            ),
                        )
                    }
                }
                add(
                    LmsQuizItem(
                        id = qObj.optString("id"),
                        courseId = qObj.optString("courseId"),
                        title = qObj.optString("title"),
                        instructions = qObj.optNullableString("instructions"),
                        timeLimitMinutes = qObj.optNullableInt("timeLimitMinutes"),
                        passingScorePercent = qObj.optInt("passingScorePercent", 40),
                        maxAttempts = qObj.optInt("maxAttempts", 1),
                        scheduledStartAt = qObj.optNullableString("scheduledStartAt"),
                        scheduledEndAt = qObj.optNullableString("scheduledEndAt"),
                        lockCourseContent = qObj.optBoolean("lockCourseContent", false),
                        negativeMarksPerWrong = qObj.optInt("negativeMarksPerWrong", 0),
                        showAnswersAfterSubmit = qObj.optBoolean("showAnswersAfterSubmit", true),
                        scheduleState = qObj.optString("scheduleState", "OPEN"),
                        questionCount = qObj.optInt("questionCount", questions.size),
                        totalMarks = qObj.optInt("totalMarks", 0),
                        attemptsUsed = qObj.optInt("attemptsUsed", 0),
                        inProgressAttempt = qObj.optJSONObject("inProgressAttempt")?.let { ip ->
                            LmsQuizInProgressAttempt(
                                id = ip.optString("id"),
                                startedAt = ip.optString("startedAt"),
                                expiresAt = ip.optNullableString("expiresAt"),
                            )
                        },
                        bestAttempt = bestObj?.let {
                            LmsQuizBestAttempt(
                                id = it.optString("id"),
                                score = it.optInt("score", 0),
                                maxScore = it.optInt("maxScore", 0),
                                percentage = it.optInt("percentage", 0),
                                passed = it.optBoolean("passed", false),
                                submittedAt = it.optString("submittedAt"),
                            )
                        },
                        latestReview = parseReviewList(qObj.optJSONArray("latestReview")),
                        questions = questions,
                    ),
                )
            }
        }

        val lockObj = obj.optJSONObject("contentLockedByExam")
        val contentLock = lockObj?.let {
            LmsCourseContentLock(
                quizId = it.optString("quizId"),
                quizTitle = it.optString("quizTitle"),
                scheduledStartAt = it.optNullableString("scheduledStartAt"),
                scheduledEndAt = it.optNullableString("scheduledEndAt"),
            )
        }

        return LmsCourseDetail(
            id = obj.optString("id"),
            title = obj.optString("title"),
            description = obj.optNullableString("description"),
            publishedAt = obj.optNullableString("publishedAt"),
            subjectName = obj.optJSONObject("subject")?.optNullableString("name"),
            teacherName = obj.optJSONObject("teacher")?.optNullableString("fullName"),
            className = obj.optJSONObject("class")?.optNullableString("name"),
            sectionName = obj.optJSONObject("section")?.optNullableString("name"),
            lessonCount = obj.optInt("lessonCount", 0),
            completedCount = obj.optInt("completedCount", 0),
            progressPercent = obj.optInt("progressPercent", 0),
            contentLockedByExam = contentLock,
            modules = modules,
            assignments = assignments,
            quizzes = quizzes,
        )
    }

    private fun parseSubmission(obj: JSONObject): LmsSubmissionItem = LmsSubmissionItem(
        id = obj.optString("id"),
        content = obj.optNullableString("content"),
        attachmentUrl = obj.optNullableString("attachmentUrl"),
        attachmentName = obj.optNullableString("attachmentName"),
        status = obj.optString("status", "SUBMITTED"),
        isLate = obj.optBoolean("isLate", false),
        score = obj.optNullableInt("score"),
        feedback = obj.optNullableString("feedback"),
        submittedAt = obj.optString("submittedAt"),
        gradedAt = obj.optNullableString("gradedAt"),
        gradedByName = obj.optNullableString("gradedByName"),
    )

    private fun parseReviewList(array: JSONArray?): List<LmsQuizReviewItem>? {
        if (array == null) return null
        return buildList(array.length()) {
            for (i in 0 until array.length()) {
                val r = array.optJSONObject(i) ?: continue
                val optsArr = r.optJSONArray("options") ?: JSONArray()
                val opts = buildList(optsArr.length()) {
                    for (j in 0 until optsArr.length()) add(optsArr.optString(j))
                }
                add(
                    LmsQuizReviewItem(
                        questionId = r.optString("questionId"),
                        prompt = r.optString("prompt"),
                        options = opts,
                        selectedOptionIndex = r.optNullableInt("selectedOptionIndex"),
                        correctOptionIndex = r.optNullableInt("correctOptionIndex"),
                        isCorrect = r.optBoolean("isCorrect", false),
                        marksEarned = r.optInt("marksEarned", 0),
                        marksPossible = r.optInt("marksPossible", 1),
                        explanation = r.optNullableString("explanation"),
                    ),
                )
            }
        }
    }

    private fun JSONObject.optNullableString(key: String): String? {
        if (isNull(key)) return null
        return optString(key).takeIf { it.isNotBlank() && it != "null" }
    }

    private fun JSONObject.optNullableInt(key: String): Int? {
        if (isNull(key)) return null
        return optInt(key)
    }
}
