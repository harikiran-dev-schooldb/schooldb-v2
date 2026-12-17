package com.schooldb.mobile.admin

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class AdminExamResultsTest {
    @Test fun separatesExamsAndKeepsMissingMarksGradesAndStatuses() {
        val results = parseAdminExamResults(JSONObject("""{
          "exams": [
            {"id":"e1","name":"Term 1","obtained":0,"maximum":100,"percentage":0,"status":"FAIL"},
            {"id":"e2","name":"Term 2","percentage":null,"status":"PENDING"}
          ],
          "subjects": [
            {"id":"math","name":"Math","results":[
              {"examId":"e1","assessmentType":"MARKS","marksObtained":0,"maxMarks":100,"status":"FAIL"},
              {"examId":"e2","assessmentType":"MARKS","marksObtained":null,"maxMarks":100,"status":"PENDING"}
            ]},
            {"id":"art","name":"Art","results":[
              {"examId":"e1","assessmentType":"GRADE","grade":"A","status":"PASS","remarks":"Good work"}
            ]}
          ]
        }"""))
        assertEquals(2, results.size)
        assertEquals(2, results[0].subjects.size)
        assertEquals(0.0, results[0].subjects[0].obtained!!, 0.0)
        assertEquals("A", results[0].subjects[1].grade)
        assertEquals("Good work", results[0].subjects[1].remarks)
        assertEquals(1, results[1].subjects.size)
        assertNull(results[1].subjects[0].obtained)
        assertNull(results[1].percentage)
        assertEquals("PENDING", results[1].subjects[0].status)
    }

    @Test fun handlesEmptyYearWithoutInventingResults() {
        assertTrue(parseAdminExamResults(JSONObject()).isEmpty())
        val exams = parseAdminExamResults(JSONObject("""{"exams":[{"id":"empty","name":"Upcoming"}]}"""))
        assertTrue(exams.single().subjects.isEmpty())
        assertNull(exams.single().percentage)
    }
}
