
import { GoogleGenAI, Type } from "@google/genai";
import { AIAnalysisResult, FileNode, FileType, DependencyGraphData } from "../types";

const apiKey = process.env.API_KEY || '';
const requireApiKey = () => { if (!apiKey) throw new Error("API Key is missing"); };

const ai = new GoogleGenAI({ apiKey });

export const analyzeMarkdownContent = async (fileName: string, content: string): Promise<AIAnalysisResult> => {
  requireApiKey();

  const model = "gemini-2.5-flash";
  
  const prompt = `
    You are a senior technical project manager and security auditor.
    Analyze the following project documentation file: "${fileName}".
    
    Content:
    ${content}

    Provide a structured analysis in JSON format including:
    1. A brief summary (max 2 sentences).
    2. A list of actionable next steps (todo items).
    3. An estimated risk level (Low, Medium, High) based on the context (e.g., security vulnerabilities = High).
    4. Relevant tags for this document.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            actionItems: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING } 
            },
            riskLevel: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
            tags: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING } 
            }
          },
          required: ["summary", "actionItems", "riskLevel", "tags"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    return JSON.parse(text) as AIAnalysisResult;

  } catch (error) {
    console.error("Gemini analysis failed:", error);
    // Fallback for demo purposes if API fails
    return {
      summary: "Could not analyze content. Please check your API key.",
      actionItems: ["Check API Key", "Retry analysis"],
      riskLevel: "Low",
      tags: ["Error"]
    };
  }
};

export const chatWithContext = async (history: {role: string, parts: string}[], newMessage: string) => {
    requireApiKey();
    
    const chat = ai.chats.create({
        model: "gemini-2.5-flash",
        history: history.map(h => ({
            role: h.role,
            parts: [{ text: h.parts }]
        }))
    });

    const result = await chat.sendMessage({ message: newMessage });
    return result.text;
}

const getAllMarkdownFiles = (node: FileNode): {id: string, name: string, excerpt: string}[] => {
    const files: {id: string, name: string, excerpt: string}[] = [];
    const collect = (n: FileNode) => {
        if (n.type === FileType.MARKDOWN && n.content) {
            files.push({ id: n.id, name: n.name, excerpt: n.content.substring(0, 300) });
        }
        n.children?.forEach(collect);
    };
    collect(node);
    return files;
};

export const analyzeProjectDependencies = async (rootNode: FileNode): Promise<DependencyGraphData> => {
    requireApiKey();

    const files = getAllMarkdownFiles(rootNode);
    const filesJson = JSON.stringify(files, null, 2);

    const prompt = `
        You are a Project Management AI. 
        Analyze the following list of project files and their content excerpts to identify dependencies between tasks.
        
        Files:
        ${filesJson}

        Tasks often depend on each other. Look for keywords like "Blocked by", "Prerequisite", "Depends on", "Foundation for", or logical sequences (e.g., Benchmark before Fuzzing).
        
        Return a JSON object representing a Directed Acyclic Graph (DAG) of the project workflow.
        
        Output format:
        {
            "nodes": [
                { "id": "file_id", "name": "Short readable name", "level": 0, "description": "Brief task description" }
            ],
            "edges": [
                { "from": "source_file_id", "to": "target_file_id", "reason": "Why it depends" }
            ],
            "summary": "A short paragraph explaining the critical path or workflow structure."
        }

        Rules for 'level':
        - Level 0: Tasks with NO dependencies.
        - Level 1: Tasks that depend only on Level 0 tasks.
        - Level 2: Tasks that depend on Level 1 tasks, etc.
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        nodes: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    id: { type: Type.STRING },
                                    name: { type: Type.STRING },
                                    level: { type: Type.INTEGER },
                                    description: { type: Type.STRING }
                                }
                            }
                        },
                        edges: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    from: { type: Type.STRING },
                                    to: { type: Type.STRING },
                                    reason: { type: Type.STRING }
                                }
                            }
                        },
                        summary: { type: Type.STRING }
                    }
                }
            }
        });

        return JSON.parse(response.text!) as DependencyGraphData;
    } catch (e) {
        console.error("Dependency analysis failed", e);
        // Fallback dummy data
        return {
            nodes: files.slice(0, 3).map((f, i) => ({ id: f.id, name: f.name.substring(0, 15), level: i, description: "Mock Node" })),
            edges: [{ from: files[0]?.id, to: files[1]?.id, reason: 'Fallback' }],
            summary: "Failed to generate graph. Please check API Key."
        };
    }
}
