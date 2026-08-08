import os
import shutil
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.runnables import RunnablePassthrough
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

VECTOR_STORE_PATH = "vectorstore"
os.makedirs("temp", exist_ok=True)

# ---------------------------------------------------------
# PERFORMANCE OPTIMIZATION: LOAD MODELS ONCE GLOBALLY
# ---------------------------------------------------------
print("Loading Embedding Model...")
embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
vectorstore = None

if os.path.exists(VECTOR_STORE_PATH):
    vectorstore = FAISS.load_local(VECTOR_STORE_PATH, embeddings, allow_dangerous_deserialization=True)
    print("Loaded existing FAISS vector store.")

class Message(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    query: str
    history: list[Message] = []

@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    global vectorstore
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    
    temp_path = f"temp/{file.filename}"
    with open(temp_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    try:
        loader = PyPDFLoader(temp_path)
        documents = loader.load()
        
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
        docs = text_splitter.split_documents(documents)
        
        if vectorstore is not None:
            vectorstore.add_documents(docs)
        else:
            vectorstore = FAISS.from_documents(docs, embeddings)
            
        vectorstore.save_local(VECTOR_STORE_PATH)
        os.remove(temp_path)
        
        return {"message": f"Successfully processed and embedded {file.filename}"}
    except Exception as e:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise HTTPException(status_code=500, detail=str(e))

from fastapi.responses import StreamingResponse

@app.post("/chat")
async def chat(request: ChatRequest):
    global vectorstore
    if vectorstore is None:
        raise HTTPException(status_code=400, detail="No documents uploaded yet. Please upload a PDF first.")
        
    if not os.environ.get("GOOGLE_API_KEY") or os.environ.get("GOOGLE_API_KEY") == "YOUR_GEMINI_API_KEY_HERE":
        raise HTTPException(status_code=500, detail="Google API Key is missing. Please add it to backend/.env")
        
    try:
        retriever = vectorstore.as_retriever(search_kwargs={"k": 5})
        llm = ChatGoogleGenerativeAI(model="gemini-3.5-flash", temperature=0.5)
        
        qa_system_prompt = (
            "You are an expert AI document analyst. Answer the user's question comprehensively based strictly on the provided context.\n"
            "If the user's question is vague, you may draw inferences from the context. "
            "However, if the answer to the user's question is completely missing from the context, you MUST politely state: 'I cannot answer this question because the information is not in the provided documents.'\n"
            "Do NOT attempt to answer questions using your outside knowledge, and do NOT make up analogies if the topic is not covered in the document.\n\n"
            "Context:\n{context}\n\n"
            "Conversation History:\n{chat_history}"
        )
        
        prompt = ChatPromptTemplate.from_messages([
            ("system", qa_system_prompt),
            ("human", "{input}"),
        ])
        
        def format_docs(docs):
            return "\n\n".join(doc.page_content for doc in docs)
            
        def format_history(history):
            if not history: return "No previous conversation."
            return "\n".join(f"{msg.role}: {msg.content}" for msg in history[-4:])
            
        rag_chain = (
            {
                "context": lambda x: format_docs(retriever.invoke(x["input"])), 
                "input": lambda x: x["input"],
                "chat_history": lambda x: format_history(x.get("history", []))
            }
            | prompt
            | llm
            | StrOutputParser()
        )
        
        async def generate():
            try:
                async for chunk in rag_chain.astream({"input": request.query, "history": request.history}):
                    yield chunk
            except Exception as e:
                yield f"\n\nError: {str(e)}"
                
        return StreamingResponse(generate(), media_type="text/plain")
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
