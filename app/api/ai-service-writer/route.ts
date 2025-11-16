import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function GET() {
  return NextResponse.json({
    ok: true,
    message: "AI service writer route is alive",
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { customerText, vehicleInfo } = body;

    if (!customerText) {
      return NextResponse.json(
        { error: "Missing customerText" },
        { status: 400 }
      );
    }

    const prompt = `
You are a professional service writer at an auto repair shop.

Turn the customer's words into a clean, organized work order description.

Vehicle: ${vehicleInfo || "Unknown vehicle"}
Customer words: ${customerText}

Respond EXACTLY in this format:

Complaint:
- ...

Possible Cause:
- ...

Recommended Tests:
- ...

Notes for Technician:
- ...
`;

    const completion = await client.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a concise, professional auto repair service writer. You write in clear bullet points.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const text = completion.choices[0]?.message?.content || "";

    return NextResponse.json({ result: text });
  } catch (err: any) {
    console.error("AI route error:", err);
    return NextResponse.json(
      { error: err.message || "Server error" },
      { status: 500 }
    );
  }
}