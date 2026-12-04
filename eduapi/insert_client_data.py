# -*- coding: utf-8 -*-
with open('src/data/mock-data.js', 'r', encoding='utf-8') as f:
    content = f.read()

new_test = """    },
    {
        id: "test_ccab_midterm",
        slug: "mid-term-ccab-ii-odd-sem-2026-27",
        title: "Mid Term CCAB-II Odd Sem 2026-27 (Campus Aptitude & Interest Mastery)",
        subject: "Quantitative Aptitude",
        duration: 45,
        totalMarks: 30,
        totalQuestions: 10,
        price: 0,
        formattedPrice: "Free",
        summary: "Official IILM University & Campus recruitment mid-term assessment on Simple Interest, Compound Interest & Core Aptitude.",
        instructions: [
            "Total duration is 45 minutes.",
            "Proctored: Full screen examination with anti-tab switch detection active.",
            "Warning action: Submit automatically after 3 warnings.",
            "Passing benchmark: 40% (12 marks out of 30).",
            "Hold questions, answers and marks until released by faculty."
        ],
        startTime: "2026-10-14T09:30:00",
        endTime: "2026-10-14T15:00:00",
        maxAttempts: 1,
        enableDurationLimit: true,
        proctored: true,
        warningAction: "Submit automatically after 3 warnings",
        shuffleQuestions: true,
        shuffleOptions: true,
        practiceQuiz: false,
        holdResults: false,
        resultsReleased: true,
        studentsCanViewMarks: true,
        sections: [
            { id: "sec_si_ci", name: "Simple & Compound Interest", questionsCount: 6 },
            { id: "sec_core_apt", name: "Core Aptitude & Fundamentals", questionsCount: 4 },
        ],
        questions: [
            {
                id: 1,
                sectionId: "sec_si_ci",
                sectionName: "Simple & Compound Interest",
                question: "At what rate per annum will Rs 32,000 yield a compound interest of Rs 5,044 in 9 months, interest being compounded quarterly?",
                options: ["A) 20%", "B) 15%", "C) 25%", "D) 10%"],
                correctAnswer: 0,
                explanation: "Principal P = 32,000, CI = 5,044 => Amount A = 37,044. Period = 9 months = 3 quarters. Let quarterly rate be R'. A = P(1 + R'/100)^3 => 37044 / 32000 = (21/20)^3 => 1 + R'/100 = 21/20 => R' = 5% per quarter. Annual rate R = 5% * 4 = 20% per annum."
            },
            {
                id: 2,
                sectionId: "sec_si_ci",
                sectionName: "Simple & Compound Interest",
                question: "The difference between the compound interest compounded annually and simple interest on a sum of Rs 10,000 for 2 years is Rs 64. What is the rate of interest per annum?",
                options: ["A) 6%", "B) 8%", "C) 7.5%", "D) 9%"],
                correctAnswer: 1,
                explanation: "Difference for 2 years = P * (R/100)^2 => 64 = 10,000 * (R/100)^2 => (R/100)^2 = 64 / 10000 => R/100 = 8/100 => R = 8% per annum."
            },
            {
                id: 3,
                sectionId: "sec_si_ci",
                sectionName: "Simple & Compound Interest",
                question: "A sum of Rs 12,000 deposited at compound interest becomes double after 5 years. How much will it become after 20 years?",
                options: ["A) Rs 14,400", "B) Rs 16,200", "C) Rs 19,200", "D) None of these"],
                correctAnswer: 3,
                explanation: "In compound interest, if the amount doubles in 5 years (2x), in 20 years (4 intervals of 5 years), it multiplies by 2^4 = 16 times. Final amount = 16 * 12,000 = Rs 1,92,000. Since Rs 1,92,000 is not listed among the first three options, 'None of these' is correct."
            },
            {
                id: 4,
                sectionId: "sec_si_ci",
                sectionName: "Simple & Compound Interest",
                question: "A sum of money amounts to Rs 4,840 in 2 years and to Rs 5,324 in 3 years at compound interest compounded annually. Find the rate of interest per annum.",
                options: ["A) 4%", "B) 8%", "C) 10%", "D) None of these"],
                correctAnswer: 2,
                explanation: "The interest earned in the 3rd year on Rs 4,840 = 5,324 - 4,840 = Rs 484. Rate of interest R = (484 / 4,840) * 100 = 10% per annum."
            },
            {
                id: 5,
                sectionId: "sec_si_ci",
                sectionName: "Simple & Compound Interest",
                question: "Rs 6,400 becomes Rs 7,936 in 2 years at simple interest. What will Rs 8,000 become in 3 years at the same rate of interest?",
                options: ["A) Rs 10,800", "B) Rs 12,600", "C) Rs 14,400", "D) None of these"],
                correctAnswer: 0,
                explanation: "Simple interest on Rs 6,400 in 2 years = 7,936 - 6,400 = Rs 1,536. Rate R = (1,536 * 100) / (6,400 * 2) = 12% per annum. For Rs 8,000 at 12% for 3 years: SI = (8,000 * 12 * 3) / 100 = Rs 2,880. Total Amount = 8,000 + 2,880 = Rs 10,800."
            },
            {
                id: 6,
                sectionId: "sec_si_ci",
                sectionName: "Simple & Compound Interest",
                question: "A person invested a certain sum at simple interest. The sum triples itself in 12 years. In how many years will it become 5 times itself?",
                options: ["A) 20 years", "B) 24 years", "C) 28 years", "D) 32 years"],
                correctAnswer: 1,
                explanation: "Triples itself means SI = 2P in 12 years => SI per year = 2P/12 = P/6. To become 5 times itself, SI needed = 4P. Time required = 4P / (P/6) = 24 years."
            },
            {
                id: 7,
                sectionId: "sec_core_apt",
                sectionName: "Core Aptitude & Fundamentals",
                question: "The sun rises in the _____.",
                options: ["A) East", "B) West", "C) North", "D) South"],
                correctAnswer: 0,
                explanation: "Earth rotates towards the east, causing the sun to appear to rise in the East."
            },
            {
                id: 8,
                sectionId: "sec_core_apt",
                sectionName: "Core Aptitude & Fundamentals",
                question: "Water boils at ____ degrees Celsius under standard atmospheric pressure.",
                options: ["A) 90", "B) 95", "C) 100", "D) 105"],
                correctAnswer: 2,
                explanation: "The standard boiling point of pure water at sea level is 100 degrees Celsius."
            },
            {
                id: 9,
                sectionId: "sec_core_apt",
                sectionName: "Core Aptitude & Fundamentals",
                question: "What is the smallest prime number?",
                options: ["A) 1", "B) 2", "C) 3", "D) 5"],
                correctAnswer: 1,
                explanation: "2 is the smallest prime number and the only even prime number."
            },
            {
                id: 10,
                sectionId: "sec_core_apt",
                sectionName: "Core Aptitude & Fundamentals",
                question: "Light travels faster than _____.",
                options: ["A) Sound", "B) Radio waves", "C) Infrared waves", "D) X-rays"],
                correctAnswer: 0,
                explanation: "Speed of light is ~300,000 km/s in vacuum, while sound travels at ~343 m/s in air."
            }
        ]
    }
"""

target = """            {
                id: 10,
                sectionId: "sec_english",
                sectionName: "English Language",
                question: "Select the correctly spelt word:",
                options: [
                    "A) Embarrasment",
                    "B) Embarrassment",
                    "C) Embarasment",
                    "D) Embarassment"
                ],
                correctAnswer: 1,
                explanation: "The correct spelling is 'Embarrassment' (double 'r' and double 's')."
            },
        ]
    }"""

if target in content:
    content = content.replace(target, target + new_test, 1)
    print("Replaced target test successfully")
else:
    print("Target test not found")

roster_code = """
// Client Reference Participants & Submission Records (From CampX LMS IILM Exam)
export const clientParticipantsRoster = [
    {
        studentId: "std_chandan",
        rollNo: "2410030194",
        name: "CHANDAN KUMAR MANDAL",
        candidateName: "CHANDAN KUMAR MANDAL",
        branch: "BTECHCSE-003",
        email: "chandan.mandal.cs28@iilm.edu",
        candidateEmail: "chandan.mandal.cs28@iilm.edu",
        marks: 16.0,
        score: 16.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 1,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:24:00.000Z",
        timeSpent: 2700,
        timeUp: true,
        timeline: [
            {
                type: "away",
                title: "Away for a Long Time",
                timestamp: "12 Oct 2026, 11:24 AM",
                detail: "Away 3951s • desktop",
                severity: "warning"
            }
        ],
        answers: { 1: 0, 2: 1, 3: 3, 4: 2, 5: 0, 6: 0, 7: 0, 8: 2, 9: 0, 10: 0 }
    },
    {
        studentId: "std_madhav",
        rollNo: "2410030195",
        name: "MADHAV VERMA",
        candidateName: "MADHAV VERMA",
        branch: "BTECHCSE-003",
        email: "madhav.verma.cs28@iilm.edu",
        candidateEmail: "madhav.verma.cs28@iilm.edu",
        marks: 11.0,
        score: 11.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:15:00.000Z",
        timeSpent: 2600,
        answers: { 1: 0, 2: 1, 3: 1, 4: 2, 5: 1, 6: 1, 7: 0, 8: 1, 9: 1, 10: 1 }
    },
    {
        studentId: "std_kirti",
        rollNo: "2410030196",
        name: "KIRTI GWALANI",
        candidateName: "KIRTI GWALANI",
        branch: "BTECHCSE-003",
        email: "kirti.gwalani.cs28@iilm.edu",
        candidateEmail: "kirti.gwalani.cs28@iilm.edu",
        marks: 20.0,
        score: 20.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:20:00.000Z",
        timeSpent: 2500,
        answers: { 1: 0, 2: 1, 3: 3, 4: 2, 5: 0, 6: 1, 7: 0, 8: 2, 9: 1, 10: 0 }
    },
    {
        studentId: "std_harshita",
        rollNo: "2410030197",
        name: "HARSHITA SHANDILYA",
        candidateName: "HARSHITA SHANDILYA",
        branch: "BTECHCSE-003",
        email: "harshita.shandilya.cs28@iilm.edu",
        candidateEmail: "harshita.shandilya.cs28@iilm.edu",
        marks: 14.0,
        score: 14.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:22:00.000Z",
        timeSpent: 2550,
        answers: { 1: 0, 2: 0, 3: 3, 4: 1, 5: 0, 6: 1, 7: 0, 8: 2, 9: 0, 10: 0 }
    },
    {
        studentId: "std_ayush_sharma",
        rollNo: "2410030203",
        name: "AYUSH KUMAR SHARMA",
        candidateName: "AYUSH KUMAR SHARMA",
        branch: "BTECHCSE-003",
        email: "ayush.sharma.cs28@iilm.edu",
        candidateEmail: "ayush.sharma.cs28@iilm.edu",
        marks: 10.0,
        score: 10.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:18:00.000Z",
        timeSpent: 2400,
        answers: { 1: 1, 2: 1, 3: 0, 4: 2, 5: 1, 6: 0, 7: 0, 8: 0, 9: 1, 10: 1 }
    },
    {
        studentId: "std_pranjul",
        rollNo: "2410030206",
        name: "PRANJUL CHATURVEDI",
        candidateName: "PRANJUL CHATURVEDI",
        branch: "BTECHCSE-003",
        email: "pranjul.chaturvedi.cs28@iilm.edu",
        candidateEmail: "pranjul.chaturvedi.cs28@iilm.edu",
        marks: 16.0,
        score: 16.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 1,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:25:00.000Z",
        timeSpent: 2700,
        answers: { 1: 0, 2: 1, 3: 3, 4: 2, 5: 0, 6: 1, 7: 1, 8: 2, 9: 0, 10: 0 }
    },
    {
        studentId: "std_divye",
        rollNo: "2410030210",
        name: "DIVYE BHATNAGAR",
        candidateName: "DIVYE BHATNAGAR",
        branch: "BTECHCSE-003",
        email: "divye.bhatnagar.cs28@iilm.edu",
        candidateEmail: "divye.bhatnagar.cs28@iilm.edu",
        marks: 17.0,
        score: 17.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:19:00.000Z",
        timeSpent: 2600,
        answers: { 1: 0, 2: 1, 3: 3, 4: 2, 5: 0, 6: 1, 7: 0, 8: 2, 9: 1, 10: 2 }
    },
    {
        studentId: "std_shruti",
        rollNo: "2410030211",
        name: "SHRUTI SINGH",
        candidateName: "SHRUTI SINGH",
        branch: "BTECHCSE-003",
        email: "shruti.singh.cs28@iilm.edu",
        candidateEmail: "shruti.singh.cs28@iilm.edu",
        marks: 13.0,
        score: 13.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:21:00.000Z",
        timeSpent: 2500,
        answers: { 1: 1, 2: 1, 3: 3, 4: 2, 5: 0, 6: 0, 7: 0, 8: 2, 9: 1, 10: 0 }
    },
    {
        studentId: "std_kartik",
        rollNo: "2410030213",
        name: "KARTIK SHARMA",
        candidateName: "KARTIK SHARMA",
        branch: "BTECHCSE-003",
        email: "kartik.sharma.cs28@iilm.edu",
        candidateEmail: "kartik.sharma.cs28@iilm.edu",
        marks: 0.0,
        score: 0.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Not Attempted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: null,
        timeSpent: 0,
        answers: {}
    },
    {
        studentId: "std_ayush_agrawal",
        rollNo: "2410030216",
        name: "AYUSH AGRAWAL",
        candidateName: "AYUSH AGRAWAL",
        branch: "BTECHCSE-003",
        email: "ayush.agrawal.cs28@iilm.edu",
        candidateEmail: "ayush.agrawal.cs28@iilm.edu",
        marks: 1.0,
        score: 1.0,
        totalMarks: 30,
        warnings: 4,
        violations: 4,
        takeovers: 0,
        longAbsences: 1,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Terminated / Flagged",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:10:00.000Z",
        timeSpent: 1200,
        timeline: [
            { type: "away", title: "Frequent Window Blur", timestamp: "12 Oct 2026, 11:05 AM", detail: "4 Tab switches detected", severity: "danger" }
        ],
        answers: { 1: 2, 2: 0, 3: 1, 4: 0, 5: 2, 6: 0, 7: 0, 8: 1, 9: 0, 10: 2 }
    },
    {
        studentId: "std_harsh_vardhan",
        rollNo: "2410030217",
        name: "HARSH VARDHAN SINGH",
        candidateName: "HARSH VARDHAN SINGH",
        branch: "BTECHCSE-003",
        email: "harsh.vardhan.cs28@iilm.edu",
        candidateEmail: "harsh.vardhan.cs28@iilm.edu",
        marks: 13.0,
        score: 13.0,
        totalMarks: 30,
        warnings: 0,
        violations: 0,
        takeovers: 0,
        longAbsences: 0,
        leftToGrade: 0,
        extraAttempts: 0,
        status: "Submitted",
        testId: "test_ccab_midterm",
        testTitle: "Mid Term CCAB-II Odd Sem 2026-27",
        submittedAt: "2026-10-12T11:23:00.000Z",
        timeSpent: 2650,
        answers: { 1: 0, 2: 1, 3: 3, 4: 0, 5: 0, 6: 1, 7: 0, 8: 0, 9: 1, 10: 0 }
    }
];
"""

if "export const clientParticipantsRoster" not in content:
    content = content + roster_code
    print("Appended clientParticipantsRoster")

with open('src/data/mock-data.js', 'w', encoding='utf-8') as f:
    f.write(content)
print("Updated src/data/mock-data.js successfully")
