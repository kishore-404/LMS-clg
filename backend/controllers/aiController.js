import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY, 
});

// FIX: Change 'export default' to 'export const'
export const getAIInsights = async (req, res) => {
  try {
    // 1. GATHER DATA
    const schoolData = {
      totalStudents: 150,
      attendanceRate: "85%",
      recentGrades: { math: 72, science: 81, history: 89, english: 76 },
      teacherFeedback: "Students are active but struggling with calculus.",
      lastExamDate: "2023-10-25"
    };

    // 2. CONSTRUCT PROMPT
    const prompt = `
      You are an AI Data Analyst for a school. Analyze this raw data: ${JSON.stringify(schoolData)}.
      
      Generate a JSON response with this EXACT structure (no markdown, just JSON):
      {
        "insights": [
          { 
            "title": "String (e.g., Student Engagement)", 
            "icon": "Users", 
            "color": "bg-blue-500", 
            "data": [{ "label": "String", "value": "String", "trend": "String (+/-%)" }] 
          }
        ],
        "recommendations": [
          { "title": "String", "description": "String", "priority": "high|medium|low" }
        ],
        "subjectPerformance": [
          { "name": "String", "value": Number (0-100), "width": "String (e.g. 80%)", "color": "bg-blue-500" }
        ]
      }
      Limit "insights" to 4 items and "recommendations" to 3 items.
    `;

    // 3. CALL OPENAI
    const completion = await openai.chat.completions.create({
      messages: [
        { role: "system", content: "You are a helpful assistant that outputs strictly JSON." },
        { role: "user", content: prompt }
      ],
      model: "gpt-3.5-turbo",
      response_format: { type: "json_object" },
    });

    // 4. PARSE & SEND
    const aiResponse = JSON.parse(completion.choices[0].message.content);
    res.json(aiResponse);

  } catch (error) {
    console.error("AI Insight Error:", error);
    res.status(500).json({ message: "Failed to generate AI insights" });
  }
};