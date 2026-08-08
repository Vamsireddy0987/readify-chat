import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, Send, FileText, Bot, User, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Cyberpunk cursor tracking
  useEffect(() => {
    const handleMouseMove = (e) => {
      document.documentElement.style.setProperty('--mouse-x', `${e.clientX}px`);
      document.documentElement.style.setProperty('--mouse-y', `${e.clientY}px`);
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setUploadStatus('error: Please upload a PDF file.');
      return;
    }

    setIsUploading(true);
    setUploadStatus('uploading: Processing document...');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('http://127.0.0.1:8000/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      
      if (response.ok) {
        setUploadStatus('success: Upload successful! You can now chat.');
      } else {
        setUploadStatus(`error: ${data.detail || 'Upload failed'}`);
      }
    } catch (error) {
      setUploadStatus('error: Error connecting to server.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = { text: input, isUser: true };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const historyForBackend = messages.map(msg => ({
        role: msg.isUser ? "user" : "assistant",
        content: msg.text
      }));

      const response = await fetch('http://127.0.0.1:8000/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: userMessage.text, history: historyForBackend }),
      });
      
      setIsLoading(false);

      if (!response.ok) {
        throw new Error(`Server returned ${response.status} ${response.statusText}`);
      }

      setMessages(prev => [...prev, { text: "", isUser: false }]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let assistantText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value, { stream: true });
        assistantText += chunk;
        
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].text = assistantText;
          return newMessages;
        });
      }
      
    } catch (error) {
      setMessages((prev) => [...prev, { text: `Error: ${error.message || 'Failed to get response'}`, isUser: false, isError: true }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-black text-slate-200 font-sans selection:bg-violet-500/40 relative overflow-hidden">
      
      {/* Dynamic Cursor Glow (Cyberpunk Violet) */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div 
          className="absolute w-[600px] h-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-[120px] pointer-events-none transition-opacity duration-300"
          style={{
            background: 'radial-gradient(circle, rgba(139,92,246,0.6) 0%, rgba(0,0,0,0) 60%)',
            left: 'var(--mouse-x, 50%)',
            top: 'var(--mouse-y, 50%)'
          }}
        />
      </div>

      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 pointer-events-none mix-blend-overlay z-0"></div>

      {/* Sidebar for Upload (Glassmorphism) */}
      <motion.div 
        initial={{ x: -100, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-80 bg-zinc-950/40 backdrop-blur-2xl border-r border-violet-900/30 flex flex-col z-20 shadow-[4px_0_24px_rgba(139,92,246,0.05)]"
      >
        <div className="p-8 border-b border-violet-900/30 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-[0_0_15px_rgba(139,92,246,0.5)] border border-violet-400/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-100 drop-shadow-sm tracking-tight">
              re<span className="text-violet-500 drop-shadow-[0_0_10px_rgba(139,92,246,0.9)]">A</span>d<span className="text-violet-500 drop-shadow-[0_0_10px_rgba(139,92,246,0.9)]">I</span>fy
            </h1>
            <p className="text-[10px] text-zinc-500 font-medium tracking-widest lowercase mt-0.5">powered by vamsi reddy</p>
          </div>
        </div>
        
        <div className="flex-1 p-6 flex flex-col gap-6">
          <div className="text-sm font-semibold text-zinc-500 uppercase tracking-widest mb-2">Knowledge Base</div>
          
          <motion.div 
            whileHover={{ scale: 1.02, boxShadow: "0 0 20px rgba(139,92,246,0.15)" }}
            whileTap={{ scale: 0.98 }}
            className="bg-black/50 rounded-2xl p-6 border border-violet-500/30 border-dashed text-center hover:bg-violet-950/30 hover:border-violet-400/60 transition-all relative group cursor-pointer"
          >
            <input 
              type="file" 
              accept=".pdf" 
              onChange={handleFileUpload} 
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              disabled={isUploading}
            />
            <div className="flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-zinc-900/80 flex items-center justify-center group-hover:bg-violet-500/20 transition-colors border border-zinc-800 group-hover:border-violet-500/40">
                <UploadCloud className="w-6 h-6 text-violet-400" />
              </div>
              <span className="text-sm font-medium text-zinc-300 group-hover:text-violet-200 transition-colors">
                {isUploading ? 'Analyzing Data...' : 'Drop Payload Here'}
              </span>
            </div>
          </motion.div>
          
          <AnimatePresence>
            {uploadStatus && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`text-sm p-4 rounded-xl flex items-start gap-3 backdrop-blur-md border ${
                  uploadStatus.startsWith('error') ? 'bg-red-950/40 text-red-400 border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.1)]' : 
                  uploadStatus.startsWith('success') ? 'bg-emerald-950/40 text-emerald-400 border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.1)]' :
                  'bg-violet-950/40 text-violet-300 border-violet-500/30 shadow-[0_0_15px_rgba(139,92,246,0.1)]'
                }`}
              >
                {uploadStatus.startsWith('error') ? <AlertCircle className="w-5 h-5 shrink-0" /> : 
                 uploadStatus.startsWith('success') ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : 
                 <UploadCloud className="w-5 h-5 shrink-0 animate-pulse" />}
                <span className="leading-relaxed font-medium">{uploadStatus.split(': ')[1] || uploadStatus}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        <div className="p-6 border-t border-violet-900/30 text-[11px] text-zinc-600 font-medium flex items-center justify-center gap-2 uppercase tracking-widest">
          Engine: Gemini 3.5 // FAISS Core
        </div>
      </motion.div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col relative z-10">
        
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 flex flex-col gap-8 scroll-smooth">
          <AnimatePresence mode="popLayout">
            {messages.length === 0 ? (
              <motion.div 
                key="empty-state"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="flex-1 flex flex-col items-center justify-center text-zinc-400 h-full"
              >
                <div className="relative mb-8">
                  <div className="absolute inset-0 bg-violet-600 blur-[50px] opacity-20 rounded-full animate-pulse"></div>
                  <div className="w-24 h-24 rounded-2xl bg-black/80 backdrop-blur-xl flex items-center justify-center shadow-[0_0_30px_rgba(139,92,246,0.15)] border border-violet-500/20 relative z-10">
                    <FileText className="w-12 h-12 text-violet-500 drop-shadow-[0_0_10px_rgba(139,92,246,0.8)]" />
                  </div>
                </div>
                <h2 className="text-3xl font-bold text-white mb-3 tracking-tight">System Ready</h2>
                <p className="text-base max-w-md text-center text-zinc-400 leading-relaxed">
                  Upload a document payload to the knowledge base, then execute queries to extract data or summarize content.
                </p>
              </motion.div>
            ) : (
              messages.map((msg, idx) => (
                <motion.div 
                  key={idx} 
                  initial={{ opacity: 0, y: 20, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.4, type: "spring", bounce: 0.3 }}
                  className={`flex gap-4 ${msg.isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(0,0,0,0.5)] border ${
                    msg.isUser ? 'bg-violet-600 border-violet-400/30' : 'bg-zinc-900 border-violet-900/50'
                  }`}>
                    {msg.isUser ? <User className="w-5 h-5 text-white" /> : <Bot className="w-5 h-5 text-violet-400 drop-shadow-[0_0_5px_rgba(139,92,246,0.8)]" />}
                  </div>
                  <div className={`max-w-[85%] md:max-w-[75%] rounded-3xl p-5 shadow-2xl ${
                    msg.isUser 
                      ? 'bg-gradient-to-br from-violet-600 to-fuchsia-700 text-white rounded-tr-sm border border-violet-400/20 shadow-[0_5px_20px_rgba(139,92,246,0.2)]' 
                      : msg.isError 
                        ? 'bg-red-950/30 text-red-200 border border-red-500/30 rounded-tl-sm backdrop-blur-xl'
                        : 'bg-zinc-900/80 text-zinc-200 border border-violet-900/30 rounded-tl-sm backdrop-blur-xl'
                  }`}>
                    <div className="prose prose-invert max-w-none text-[15px] leading-relaxed prose-p:leading-relaxed prose-pre:bg-black/60 prose-pre:border prose-pre:border-violet-900/50 prose-img:rounded-xl">
                      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                        {msg.text}
                      </ReactMarkdown>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
            
            {isLoading && (
              <motion.div 
                key="loading-indicator"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex gap-4 flex-row"
              >
                <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-lg bg-zinc-900 border border-violet-900/50">
                  <Bot className="w-5 h-5 text-violet-400 drop-shadow-[0_0_5px_rgba(139,92,246,0.8)]" />
                </div>
                <div className="bg-zinc-900/80 border border-violet-900/30 rounded-3xl rounded-tl-sm p-5 flex gap-2 items-center backdrop-blur-xl shadow-2xl h-[60px]">
                  <motion.div animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0 }} className="w-2 h-2 bg-violet-400 rounded-full shadow-[0_0_8px_rgba(139,92,246,0.8)]" />
                  <motion.div animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.2 }} className="w-2 h-2 bg-violet-400 rounded-full shadow-[0_0_8px_rgba(139,92,246,0.8)]" />
                  <motion.div animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.4 }} className="w-2 h-2 bg-violet-400 rounded-full shadow-[0_0_8px_rgba(139,92,246,0.8)]" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div ref={messagesEndRef} className="h-4" />
        </div>

        {/* Input Area (Glassmorphism) */}
        <div className="p-4 md:p-6 bg-transparent z-20">
          <motion.form 
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.5, type: "spring", bounce: 0.2 }}
            onSubmit={handleSendMessage} 
            className="relative max-w-4xl mx-auto flex items-end gap-3 bg-black/60 backdrop-blur-2xl border border-violet-500/20 rounded-[2rem] p-2 shadow-[0_0_40px_rgba(139,92,246,0.05)] focus-within:bg-black/80 focus-within:border-violet-500/50 focus-within:shadow-[0_0_40px_rgba(139,92,246,0.15)] transition-all duration-300"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Initialize query sequence..."
              className="flex-1 bg-transparent border-none px-6 py-4 text-slate-200 focus:outline-none focus:ring-0 text-[15px] placeholder:text-zinc-600"
              disabled={isLoading}
            />
            <motion.button 
              whileHover={{ scale: 1.05, boxShadow: "0 0 15px rgba(139,92,246,0.6)" }}
              whileTap={{ scale: 0.95 }}
              type="submit" 
              disabled={isLoading || !input.trim()}
              className="bg-violet-600 hover:bg-violet-500 text-white w-12 h-12 rounded-full flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(139,92,246,0.3)] border border-violet-400/30 disabled:opacity-50 disabled:cursor-not-allowed m-1 transition-colors"
            >
              <Send className="w-5 h-5 ml-0.5 drop-shadow-md" />
            </motion.button>
          </motion.form>
          <div className="text-center mt-3 text-[11px] text-zinc-600 font-medium uppercase tracking-widest">
            System responses may contain inaccuracies. Manual verification recommended.
          </div>
        </div>
      </div>
      
    </div>
  );
}

export default App;
