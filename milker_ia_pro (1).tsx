import React, { useState, useRef, useEffect } from 'react';
import {
    LayoutDashboard, Network, Presentation, FileText, MessageSquare, 
    Crown, Menu, X, Send, Bot, User, Upload, Download, Loader2, 
    ChevronLeft, ChevronRight, Volume2, VolumeX, Sparkles, Sliders, 
    Plus, Trash2, Edit3, CheckCircle, HelpCircle, RefreshCw, Layers,
    Play, Image as ImageIcon, BookOpen, BrainCircuit, SlidersHorizontal, 
    Settings, Globe, Eye, Palette, FileJson, ArrowRight, Check, CheckSquare,
    Video, Youtube, List, Clipboard, ArrowDown
} from 'lucide-react';

// ============================================================================
// UTILITIES (AUDIO, WAVE, CONVERSIONS)
// ============================================================================

function pcmToWav(pcm16, sampleRate) {
    const buffer = new ArrayBuffer(44 + pcm16.length * 2);
    const view = new DataView(buffer);
    
    view.setUint32(0, 0x52494646, false); // "RIFF"
    view.setUint32(4, 36 + pcm16.length * 2, true);
    view.setUint32(8, 0x57415645, false); // "WAVE"
    view.setUint32(12, 0x666d7420, false); // chunk "fmt "
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    view.setUint32(36, 0x64617461, false); // chunk "data"
    view.setUint32(40, pcm16.length * 2, true);
    
    for (let i = 0; i < pcm16.length; i++) {
        view.setInt16(44 + i * 2, pcm16[i], true);
    }
    
    return new Blob([buffer], { type: 'audio/wav' });
}

function base64ToArrayBuffer(base64) {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
}

// ============================================================================
// BASIC UI COMPONENTS
// ============================================================================

const Button = ({ children, onClick, variant = 'primary', className = '', disabled = false, icon: Icon }) => {
    const baseStyle = "px-4 py-2.5 rounded-xl font-bold transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm active:scale-95 shrink-0";
    const variants = {
        primary: "bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-slate-950 shadow-lg shadow-amber-500/10",
        secondary: "bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/80 backdrop-blur-sm",
        outline: "border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 hover:border-amber-400",
        ghost: "hover:bg-slate-800 text-slate-400 hover:text-slate-200",
        emerald: "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg shadow-emerald-500/20",
        purple: "bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white shadow-lg shadow-purple-500/20",
        danger: "bg-red-600/20 text-red-400 border border-red-500/30 hover:bg-red-600/30"
    };
    return (
        <button onClick={onClick} disabled={disabled} className={`${baseStyle} ${variants[variant]} ${className}`}>
            {Icon && <Icon size={16} className="shrink-0" />}
            {children}
        </button>
    );
};

const Input = ({ value, onChange, placeholder, type = "text", className = "", icon: Icon, onKeyPress }) => (
    <div className={`relative flex items-center w-full ${className}`}>
        {Icon && <Icon className="absolute left-3.5 text-slate-400 w-5 h-5" />}
        <input
            type={type}
            value={value}
            onChange={onChange}
            onKeyPress={onKeyPress}
            placeholder={placeholder}
            className={`w-full bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-3.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/50 transition-all ${Icon ? 'pl-11' : ''}`}
        />
    </div>
);

const Card = ({ children, className = "" }) => (
    <div className={`bg-slate-900/60 border border-slate-800/80 backdrop-blur-md rounded-2xl p-6 shadow-2xl ${className}`}>
        {children}
    </div>
);

// ============================================================================
// MILKER ENGINE (API INTERFACES)
// ============================================================================

const generateGeminiResponse = async (promptText, type = 'chat', imageAttachment = null) => {
    try {
        const apiKey = ""; 
        const modelName = "gemini-2.5-flash-preview-09-2025";
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

        let systemInstruction = "Eres MILKER IA, la plataforma premium de inteligencia artificial más avanzada para estudiantes y profesionales. Responde de forma brillante, ordenada y profesional en español.";
        let responseSchema = null;

        if (type === 'map') {
            systemInstruction += " Diseña un mapa mental o conceptual estructurado en JSON. El título debe ser claro y los nodos deben tener ramas detalladas con IDs numéricos correlativos únicos. Cada nodo debe tener un color de acento recomendado (blue, emerald, purple, rose, amber).";
            responseSchema = {
                type: "OBJECT",
                properties: {
                    titulo: { type: "STRING" },
                    descripcion_general: { type: "STRING" },
                    nodos: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                id: { type: "NUMBER" },
                                titulo: { type: "STRING" },
                                descripcion: { type: "STRING" },
                                color: { type: "STRING", description: "blue, emerald, purple, rose, or amber" },
                                detalles: { type: "ARRAY", items: { type: "STRING" } },
                                parentId: { type: "NUMBER", description: "ID del nodo padre para jerarquías, o null para nodos principales" }
                            },
                            required: ["id", "titulo", "descripcion", "color", "detalles"]
                        }
                    }
                },
                required: ["titulo", "descripcion_general", "nodos"]
            };
        } else if (type === 'presentation') {
            systemInstruction += " Diseña una presentación estructurada como Gamma App. Devuelve un arreglo JSON de diapositivas (slides). Cada slide debe proponer una maquetación (split, reverse, list, grid). Los textos de los puntos deben ser ricos, detallados, profundos e informativos.";
            responseSchema = {
                type: "ARRAY",
                items: {
                    type: "OBJECT",
                    properties: {
                        tipo: { type: "STRING", description: "portada, contenido, comparativa, o cierre" },
                        titulo: { type: "STRING" },
                        subtitulo: { type: "STRING" },
                        puntos: { type: "ARRAY", items: { type: "STRING" } },
                        sugerencia_imagen: { type: "STRING", description: "Prompt de ilustración conceptual en inglés muy descriptivo para generar con IA" },
                        layout: { type: "STRING", description: "split (texto izquierda, imagen derecha), reverse (imagen izquierda, texto derecha), list (lista vertical limpia), o grid (tarjetas de puntos)" }
                    },
                    required: ["tipo", "titulo", "sugerencia_imagen", "layout"]
                }
            };
        } else if (type === 'summary') {
            systemInstruction += " Resume de manera estructurada. Devuelve un JSON con ideas clave y conclusión.";
            responseSchema = {
                type: "OBJECT",
                properties: {
                    titulo: { type: "STRING" },
                    puntos_clave: { type: "ARRAY", items: { type: "STRING" } },
                    parrafo_final: { type: "STRING" }
                },
                required: ["titulo", "puntos_clave", "parrafo_final"]
            };
        } else if (type === 'video-summary') {
            systemInstruction += " Diseña un resumen estructurado de un video de YouTube en formato JSON. Divide el contenido en secciones lógicas, añade ideas clave para cada sección y entrega conclusiones analíticas profundas.";
            responseSchema = {
                type: "OBJECT",
                properties: {
                    titulo_video: { type: "STRING" },
                    descripcion_corta: { type: "STRING" },
                    secciones: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                titulo_seccion: { type: "STRING" },
                                contenido_sintesis: { type: "STRING" },
                                puntos_clave: { type: "ARRAY", items: { type: "STRING" } }
                            },
                            required: ["titulo_seccion", "contenido_sintesis", "puntos_clave"]
                        }
                    },
                    conclusión_global: { type: "STRING" }
                },
                required: ["titulo_video", "descripcion_corta", "secciones", "conclusión_global"]
            };
        } else if (type === 'study') {
            systemInstruction += " Genera material interactivo en JSON con flashcards y quiz de opción múltiple.";
            responseSchema = {
                type: "OBJECT",
                properties: {
                    flashcards: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                pregunta: { type: "STRING" },
                                respuesta: { type: "STRING" }
                            },
                            required: ["pregunta", "respuesta"]
                        }
                    },
                    quiz: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                pregunta: { type: "STRING" },
                                opciones: { type: "ARRAY", items: { type: "STRING" } },
                                respuesta_correcta: { type: "NUMBER" }
                            },
                            required: ["pregunta", "opciones", "respuesta_correcta"]
                        }
                    }
                },
                required: ["flashcards", "quiz"]
            };
        }

        const parts = [{ text: promptText }];
        if (imageAttachment) {
            parts.push({
                inlineData: {
                    mimeType: imageAttachment.mimeType,
                    data: imageAttachment.base64
                }
            });
        }

        const payload = {
            contents: [{ role: "user", parts: parts }],
            systemInstruction: { parts: [{ text: systemInstruction }] }
        };

        if (responseSchema) {
            payload.generationConfig = {
                responseMimeType: "application/json",
                responseSchema: responseSchema
            };
        }

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        if (result.error) throw new Error(result.error.message);

        if (result.candidates && result.candidates.length > 0) {
            let responseText = result.candidates[0].content.parts[0].text;
            if (responseSchema) {
                responseText = responseText.replace(/```json\n?|\n?```/g, '').trim();
                return JSON.parse(responseText);
            }
            return responseText;
        }
        throw new Error("No se pudo obtener respuesta del motor de MILKER IA.");
    } catch (e) {
        console.error("Error en motor MILKER IA:", e);
        throw e;
    }
};

const generateTTSWithGemini = async (text, voiceName = "Zephyr") => {
    try {
        const apiKey = "";
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`;
        
        const payload = {
            contents: [{ parts: [{ text: `Say clearly in Spanish: ${text}` }] }],
            generationConfig: {
                responseModalalities: ["AUDIO"],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: voiceName }
                    }
                }
            }
        };

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        const part = result?.candidates?.[0]?.content?.parts?.[0];
        const audioData = part?.inlineData?.data;
        const mimeType = part?.inlineData?.mimeType;

        if (audioData && mimeType && mimeType.startsWith("audio/")) {
            const sampleRateMatch = mimeType.match(/rate=(\d+)/);
            const sampleRate = sampleRateMatch ? parseInt(sampleRateMatch[1], 10) : 24000;
            const pcmData = base64ToArrayBuffer(audioData);
            const pcm16 = new Int16Array(pcmData);
            const wavBlob = pcmToWav(pcm16, sampleRate);
            return URL.createObjectURL(wavBlob);
        }
        return null;
    } catch (error) {
        console.error("Error en TTS:", error);
        return null;
    }
};

const generateImageWithGemini = async (prompt) => {
    try {
        const apiKey = "";
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`;
        
        const payload = {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseModalities: ['IMAGE'] }
        };

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        const part = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        
        if (part) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
        return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=800&height=500&nologo=true`;
    } catch (error) {
        console.error("Error al generar ilustración:", error);
        return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=800&height=500&nologo=true`;
    }
};

// ============================================================================
// THEMES & CUSTOM STYLES
// ============================================================================

const VISUAL_THEMES = {
    obsidian: {
        bg: 'from-slate-950 via-slate-900 to-amber-950/20',
        card: 'bg-slate-900/80 border-amber-500/20 shadow-amber-500/5',
        accent: 'text-amber-400',
        badge: 'bg-amber-500/10 border-amber-400/20 text-amber-400',
        button: 'from-amber-600 to-yellow-600 hover:from-amber-700 hover:to-yellow-700 shadow-amber-500/20 text-slate-950',
        name: 'Obsidian Gold'
    },
    cyberpunk: {
        bg: 'from-black via-zinc-950 to-fuchsia-950/30',
        card: 'bg-zinc-900/90 border-fuchsia-500/30 shadow-fuchsia-500/10',
        accent: 'text-fuchsia-400',
        badge: 'bg-fuchsia-500/10 border-fuchsia-400/20 text-fuchsia-400',
        button: 'from-fuchsia-600 to-pink-600 hover:from-fuchsia-700 hover:to-pink-700 shadow-fuchsia-500/20 text-white',
        name: 'Cyberpunk Neon'
    },
    emerald: {
        bg: 'from-slate-950 via-slate-900 to-emerald-950/20',
        card: 'bg-slate-900/80 border-emerald-500/20 shadow-emerald-500/5',
        accent: 'text-emerald-400',
        badge: 'bg-emerald-500/10 border-emerald-400/20 text-emerald-400',
        button: 'from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-500/20 text-white',
        name: 'Minimal Emerald'
    },
    royal: {
        bg: 'from-slate-950 via-slate-900 to-blue-950/30',
        card: 'bg-slate-900/80 border-blue-500/20 shadow-blue-500/5',
        accent: 'text-blue-400',
        badge: 'bg-blue-500/10 border-blue-400/20 text-blue-400',
        button: 'from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/20 text-white',
        name: 'Royal Blue'
    }
};

// ============================================================================
// SHARED COMPONENTS
// ============================================================================

const CustomHeader = ({ title, subtitle, icon: Icon, themeAccent }) => (
    <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
            <h2 className="text-3xl font-extrabold text-white flex items-center gap-2 tracking-tight">
                {Icon && <Icon className={themeAccent || 'text-amber-400'} size={28} />} {title}
            </h2>
            <p className="text-slate-400 mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-2.5 rounded-xl shrink-0">
            <span className="text-xs font-bold text-amber-400 tracking-wider flex items-center gap-1">
                <Crown size={14} /> MILKER ENGINE ACTIVO
            </span>
        </div>
    </div>
);

// ============================================================================
// VIEW 1: DASHBOARD
// ============================================================================

const DashboardView = ({ setActiveTab }) => {
    const tools = [
        { id: 'maps', icon: Network, title: 'Mapas de Ideas', desc: 'Conceptual, Mental, Ishikawa o Flujos interactivos editables.', color: 'text-blue-400', bg: 'bg-blue-500/10' },
        { id: 'presentations', icon: Presentation, title: 'Presentaciones', desc: 'Presentaciones asimétricas de alto impacto con ilustraciones integradas.', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
        { id: 'summaries', icon: FileText, title: 'Sintetizador', desc: 'Convierte grandes apuntes en resúmenes organizados con IA.', color: 'text-purple-400', bg: 'bg-purple-500/10' },
        { id: 'videos', icon: Youtube, title: 'Resumen de Video', desc: 'Extrae contenido, ideas fuerza y capítulos de enlaces de YouTube.', color: 'text-red-400', bg: 'bg-red-500/10' },
        { id: 'study', icon: Layers, title: 'Evaluación', desc: 'Pon a prueba tus conocimientos con flashcards interactivas y quizzes.', color: 'text-amber-400', bg: 'bg-amber-500/10' },
        { id: 'chat', icon: MessageSquare, title: 'Tutor Chat', desc: 'Un consultor inteligente para guiar tu aprendizaje.', color: 'text-rose-400', bg: 'bg-rose-500/10' },
    ];

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-4xl font-extrabold text-white tracking-tight leading-none">Bienvenido a MILKER IA Pro 🚀</h2>
                    <p className="text-slate-400 mt-2 text-base">La suite educativa premium número uno para la estructuración y creación de contenidos.</p>
                </div>
                <div className="bg-gradient-to-r from-amber-500/20 to-indigo-500/10 border border-amber-500/30 px-4 py-2.5 rounded-xl flex items-center gap-2 shrink-0">
                    <Sparkles className="text-amber-400 animate-pulse" size={18} />
                    <span className="text-sm font-semibold text-white">MILKER V2.5 Activado</span>
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {tools.map((tool) => (
                    <div 
                        key={tool.id} 
                        onClick={() => setActiveTab(tool.id)}
                        className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 cursor-pointer hover:border-amber-500/40 hover:bg-slate-800/60 transition-all hover:-translate-y-1 shadow-lg hover:shadow-amber-500/10 group flex flex-col h-full"
                    >
                        <div className={`${tool.bg} ${tool.color} w-14 h-14 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform`}>
                            <tool.icon size={26} />
                        </div>
                        <h3 className="text-xl font-bold text-white mb-2 group-hover:text-amber-400 transition-colors">{tool.title}</h3>
                        <p className="text-slate-400 text-sm leading-relaxed flex-grow">{tool.desc}</p>
                        <div className="mt-5 flex items-center gap-1.5 text-xs font-bold text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity">
                            Abrir herramienta <ArrowRight size={14} />
                        </div>
                    </div>
                ))}
            </div>

            <Card className="border-indigo-500/20 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950/20 mt-8">
                <div className="flex flex-col lg:flex-row items-center gap-6 justify-between">
                    <div className="space-y-2 max-w-xl text-left">
                        <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-3 py-1 rounded-full text-xs font-extrabold tracking-widest uppercase">Listo para la Web</span>
                        <h3 className="text-2xl font-bold text-white">¿Listo para desplegar tu sitio en Netlify?</h3>
                        <p className="text-slate-400 text-sm leading-relaxed">
                            Hemos habilitado un módulo de exportación de código estático. Genera tu contenido, descárgalo como un paquete auto-ejecutable y publícalo en Netlify gratis en menos de un minuto.
                        </p>
                    </div>
                    <Button onClick={() => setActiveTab('netlify')} variant="primary" className="w-full lg:w-auto" icon={Globe}>
                        Ir al Exportador de Netlify
                    </Button>
                </div>
            </Card>
        </div>
    );
};

// ============================================================================
// VIEW 2: PRESENTATIONS (GAMMA STYLE - ACCOMPANYING TEXT)
// ============================================================================

const PresentationsView = () => {
    const [topic, setTopic] = useState('');
    const [slides, setSlides] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [currentSlide, setCurrentSlide] = useState(0);
    const [slideImages, setSlideImages] = useState({});
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);
    
    // Configs
    const [tone, setTone] = useState('Académico');
    const [theme, setTheme] = useState('obsidian');
    const [slidesCount, setSlidesCount] = useState('5');

    // Editor States
    const [editingSlideIndex, setEditingSlideIndex] = useState(null);
    const [editTitle, setEditTitle] = useState('');
    const [editSub, setEditSub] = useState('');
    const [editPoints, setEditPoints] = useState('');

    const currentTheme = VISUAL_THEMES[theme];

    const handleGenerate = async () => {
        if (!topic.trim()) return;
        setIsLoading(true);
        try {
            const prompt = `Actúa como diseñador experto de diapositivas en Gamma App. Crea una presentación premium y didáctica sobre: "${topic}". 
            Tono: ${tone}. 
            Número aproximado de slides: ${slidesCount}. 
            Usa los mejores layouts (split, reverse, list, grid) de manera variada.`;
            
            const result = await generateGeminiResponse(prompt, 'presentation');
            setSlides(result);
            setCurrentSlide(0);
            setSlideImages({});
        } catch (error) {
            console.error(error);
            alert("Error al generar la presentación. Intenta de nuevo.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const fetchSlideImage = async () => {
            if (slides && slides[currentSlide] && !slideImages[currentSlide]) {
                setIsGeneratingImage(true);
                const prompt = slides[currentSlide].sugerencia_imagen || slides[currentSlide].titulo;
                const imageUrl = await generateImageWithGemini(`${prompt}, gorgeous highly detailed illustration, modern digital design style`);
                setSlideImages(prev => ({ ...prev, [currentSlide]: imageUrl }));
                setIsGeneratingImage(false);
            }
        };
        fetchSlideImage();
    }, [currentSlide, slides, slideImages]);

    const handleSaveSlideChanges = () => {
        if (!slides || editingSlideIndex === null) return;
        const updated = [...slides];
        updated[editingSlideIndex] = {
            ...updated[editingSlideIndex],
            titulo: editTitle,
            subtitulo: editSub,
            puntos: editPoints.split('\n').filter(Boolean)
        };
        setSlides(updated);
        setEditingSlideIndex(null);
    };

    const triggerPrintPDF = () => {
        window.print();
    };

    return (
        <div className="flex flex-col h-full space-y-6 animate-in fade-in duration-500">
            <CustomHeader 
                title="Presentaciones" 
                subtitle="Presentaciones asimétricas de última generación con arte digital integrado y maquetación inteligente." 
                icon={Presentation}
                themeAccent={currentTheme.accent}
            />

            <Card className="flex flex-col gap-5 text-left">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-400 mb-1.5 font-bold">¿Qué deseas exponer hoy?</label>
                        <Input 
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder="Ej: Futuro de la computación cuántica, Plan de marketing digital..."
                            icon={Sparkles}
                            onKeyPress={(e) => e.key === 'Enter' && handleGenerate()}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-1.5 font-bold">Tono Profesional</label>
                        <select 
                            value={tone} 
                            onChange={(e) => setTone(e.target.value)} 
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-3.5 text-slate-200 text-sm focus:outline-none focus:border-amber-500"
                        >
                            <option value="Académico">Académico (Riguroso)</option>
                            <option value="Corporativo">Corporativo (Ejecutivo)</option>
                            <option value="Creativo">Creativo (Innovador)</option>
                            <option value="Conciso">Conciso (Pitch Deck)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-1.5 font-bold">Estilo Visual</label>
                        <select 
                            value={theme} 
                            onChange={(e) => setTheme(e.target.value)} 
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-3.5 text-slate-200 text-sm focus:outline-none focus:border-amber-500"
                        >
                            <option value="obsidian">Obsidian Gold</option>
                            <option value="cyberpunk">Cyberpunk Neon</option>
                            <option value="emerald">Minimal Emerald</option>
                            <option value="royal">Royal Blue</option>
                        </select>
                    </div>
                </div>

                <div className="flex justify-between items-center flex-wrap gap-3">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">Nº Diapositivas:</span>
                        <input 
                            type="number" 
                            min="3" 
                            max="10" 
                            value={slidesCount} 
                            onChange={(e) => setSlidesCount(e.target.value)} 
                            className="w-16 bg-slate-900 border border-slate-800 rounded-xl px-2 py-1.5 text-center text-slate-200 font-bold"
                        />
                    </div>
                    <Button onClick={handleGenerate} disabled={isLoading || !topic} className={currentTheme.button}>
                        {isLoading ? <><Loader2 className="animate-spin text-slate-950" size={16}/> Diseñando slides...</> : 'Construir Presentación'}
                    </Button>
                </div>
            </Card>

            <div className="flex-1 min-h-[500px] flex flex-col xl:flex-row gap-6 print-container text-left">
                {slides ? (
                    <>
                        {/* Sidebar Thumbnails */}
                        <div className="w-full xl:w-56 flex xl:flex-col gap-3 overflow-x-auto xl:overflow-y-auto bg-slate-950/80 p-3 rounded-2xl border border-slate-800 custom-scrollbar shrink-0 print:hidden">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-2 mb-1 hidden xl:block text-left">Diapositivas</span>
                            {slides.map((slide, idx) => (
                                <div 
                                    key={idx} 
                                    onClick={() => setCurrentSlide(idx)}
                                    className={`shrink-0 xl:w-full w-36 aspect-video rounded-xl border-2 cursor-pointer transition-all overflow-hidden p-2.5 flex flex-col justify-between text-left relative ${
                                        currentSlide === idx ? 'border-amber-500 bg-slate-900' : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
                                    }`}
                                >
                                    <div className="z-10 flex flex-col">
                                        <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider mb-0.5">SLIDE {idx + 1}</span>
                                        <h4 className="text-xs text-white font-bold line-clamp-2 leading-snug">{slide.titulo}</h4>
                                    </div>
                                    <span className="z-10 text-[8px] bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 text-slate-400 self-start uppercase tracking-wider">{slide.layout}</span>
                                </div>
                            ))}
                        </div>

                        {/* Interactive Editor and Viewer */}
                        <div className="flex-grow flex flex-col space-y-4">
                            {/* Toolbar */}
                            <div className="flex justify-between items-center bg-slate-900/40 border border-slate-800 px-4 py-2.5 rounded-xl print:hidden">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-400">Layout activo:</span>
                                    <span className="bg-amber-500/10 text-amber-400 px-2.5 py-1 rounded-full border border-amber-500/20 text-xs font-bold uppercase tracking-wider">{slides[currentSlide].layout}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button variant="secondary" className="py-1.5 text-xs" icon={Edit3} onClick={() => {
                                        setEditingSlideIndex(currentSlide);
                                        setEditTitle(slides[currentSlide].titulo);
                                        setEditSub(slides[currentSlide].subtitulo || '');
                                        setEditPoints(slides[currentSlide].puntos ? slides[currentSlide].puntos.join('\n') : '');
                                    }}>Editar Diapositiva</Button>
                                    <Button variant="outline" className="py-1.5 text-xs" icon={Download} onClick={triggerPrintPDF}>Descargar PDF</Button>
                                </div>
                            </div>

                            {/* True Gamma Style Slide View */}
                            <div className="flex-1 bg-slate-950 border border-slate-800 rounded-3xl p-6 md:p-10 relative overflow-hidden flex flex-col justify-between aspect-[16/10] shadow-2xl transition-all print:border-none print:shadow-none print:p-0">
                                
                                {/* Background Grid Pattern */}
                                <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '32px 32px' }}></div>
                                
                                {/* Brand Tag */}
                                <div className="flex justify-between items-center border-b border-slate-800/80 pb-4 z-10">
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">MILKER IA • PRESENTACIONES</span>
                                    <span className="text-xs font-extrabold text-amber-500 bg-amber-500/5 border border-amber-500/20 px-3 py-1 rounded-full uppercase">{slides[currentSlide].tipo}</span>
                                </div>

                                {/* Slide Layout Router - Accompanying Text Layout */}
                                <div className="flex-grow flex flex-col md:flex-row items-stretch justify-center gap-8 py-6 z-10">
                                    
                                    {/* Left Text Block */}
                                    <div className="flex-1 space-y-4 text-left w-full flex flex-col justify-center">
                                        <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight">
                                            {slides[currentSlide].titulo}
                                        </h2>
                                        {slides[currentSlide].subtitulo && (
                                            <p className="text-base text-slate-400 font-semibold">{slides[currentSlide].subtitulo}</p>
                                        )}
                                        
                                        {/* Points rendering based on Layout Style */}
                                        {slides[currentSlide].layout === 'grid' ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                                                {slides[currentSlide].puntos?.map((pt, i) => (
                                                    <div key={i} className="bg-slate-900/60 border border-slate-800/80 p-3 rounded-xl hover:border-amber-500/30 transition-colors">
                                                        <div className="w-2 h-2 rounded-full bg-amber-500 mb-2"></div>
                                                        <p className="text-xs text-slate-300 leading-relaxed font-medium">{pt}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <ul className="space-y-2.5 mt-2">
                                                {slides[currentSlide].puntos?.map((pt, i) => (
                                                    <li key={i} className="flex items-start gap-3">
                                                        <span className="mt-2 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
                                                        <span className="text-sm md:text-base text-slate-300 leading-relaxed font-medium">{pt}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>

                                    {/* Right/Left Image Companion block (Gamma Style - Side to side, never background) */}
                                    {(slides[currentSlide].layout === 'split' || slides[currentSlide].layout === 'reverse' || slides[currentSlide].layout === 'list') && (
                                        <div className={`w-full md:w-[42%] aspect-[4/3] bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden relative shadow-xl shrink-0 flex items-center justify-center ${slides[currentSlide].layout === 'reverse' ? 'md:-order-1' : ''}`}>
                                            {slideImages[currentSlide] ? (
                                                <img src={slideImages[currentSlide]} alt={slides[currentSlide].titulo} className="w-full h-full object-cover rounded-2xl" />
                                            ) : (
                                                <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4">
                                                    <Loader2 className="animate-spin text-amber-500" size={24} />
                                                    <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold text-center">Generando ilustración MILKER AI...</span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Slide Footer */}
                                <div className="border-t border-slate-800/80 pt-4 flex justify-between items-center text-[10px] text-slate-500 z-10">
                                    <span>PÁGINA {currentSlide + 1} DE {slides.length}</span>
                                    <span>ILUSTRADO CON MILKER AI GRAPHICS</span>
                                </div>
                            </div>

                            {/* Floating Nav Controls */}
                            <div className="flex justify-between items-center print:hidden">
                                <Button 
                                    variant="secondary" 
                                    onClick={() => setCurrentSlide(prev => Math.max(0, prev - 1))}
                                    disabled={currentSlide === 0}
                                    icon={ChevronLeft}
                                >Anterior</Button>
                                <Button 
                                    variant="secondary" 
                                    onClick={() => setCurrentSlide(prev => Math.min(slides.length - 1, prev + 1))}
                                    disabled={currentSlide === slides.length - 1}
                                >Siguiente <ChevronRight size={16} /></Button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 bg-slate-900/10 rounded-3xl border border-slate-800 border-dashed py-24">
                        <Presentation size={64} className="mb-4 text-slate-700" />
                        <h3 className="text-lg font-bold text-slate-300">Genera diapositivas de alto impacto</h3>
                        <p className="text-sm max-w-sm text-center mt-1">Escribe tu idea arriba y la inteligencia artificial de MILKER maquetará tu presentación de inmediato.</p>
                    </div>
                )}
            </div>

            {/* Slide Editor Modal */}
            {editingSlideIndex !== null && (
                <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in">
                    <Card className="w-full max-w-2xl border border-slate-700 shadow-2xl text-left">
                        <div className="flex justify-between items-center mb-6 border-b border-slate-800 pb-4">
                            <h3 className="text-xl font-bold text-white flex items-center gap-2"><Edit3 size={20} className="text-amber-400" /> Editar Diapositiva #{editingSlideIndex + 1}</h3>
                            <button onClick={() => setEditingSlideIndex(null)} className="text-slate-400 hover:text-white transition-colors"><X size={20} /></button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Título del Slide</label>
                                <input 
                                    type="text" 
                                    value={editTitle} 
                                    onChange={(e) => setEditTitle(e.target.value)} 
                                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all font-semibold"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Subtítulo / Introducción</label>
                                <input 
                                    type="text" 
                                    value={editSub} 
                                    onChange={(e) => setEditSub(e.target.value)} 
                                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Puntos Clave (Uno por línea)</label>
                                <textarea 
                                    rows="6"
                                    value={editPoints} 
                                    onChange={(e) => setEditPoints(e.target.value)} 
                                    className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all font-mono text-sm resize-none"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-6 border-t border-slate-800 pt-4">
                            <Button variant="ghost" onClick={() => setEditingSlideIndex(null)}>Cancelar</Button>
                            <Button variant="primary" className="bg-amber-500 hover:bg-amber-600" onClick={handleSaveSlideChanges}>Guardar Diapositiva</Button>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

// ============================================================================
// VIEW 3: MIND MAPS PRO (COMPLEX & INTERACTIVE ARCHITECTURES)
// ============================================================================

const MapsAdvancedView = () => {
    const [topic, setTopic] = useState('');
    const [mapType, setMapType] = useState('conceptual');
    const [isLoading, setIsLoading] = useState(false);
    const [mapData, setMapData] = useState(null);
    const [mapImage, setMapImage] = useState(null);
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);
    const [imageAttachment, setImageAttachment] = useState(null);
    const [editingNode, setEditingNode] = useState(null);
    const [nodeTitle, setNodeTitle] = useState('');
    const [nodeDesc, setNodeDesc] = useState('');
    const [nodeColor, setNodeColor] = useState('blue');
    const [nodeDetails, setNodeDetails] = useState('');
    
    // Voice Assistant States
    const [isAudioPlaying, setIsAudioPlaying] = useState(false);
    const [selectedVoice, setSelectedVoice] = useState('Zephyr');
    const audioRef = useRef(null);

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64String = reader.result.split(',')[1];
            setImageAttachment({ base64: base64String, mimeType: file.type, name: file.name });
        };
        reader.readAsDataURL(file);
    };

    const handleGenerateMap = async () => {
        if (!topic && !imageAttachment) return;
        setIsLoading(true);
        try {
            const promptContext = imageAttachment 
                ? `Analiza visualmente la imagen y crea un mapa de ideas premium del tipo: ${mapType}. Organiza los nodos detalladamente, define un color recomendado para cada nodo (blue, emerald, purple, rose, amber) y un parentId correlativo para jerarquías.`
                : `Crea un mapa mental/diagrama interactivo premium de tipo ${mapType} con contenido rico, avanzado, exhaustivo e informativo sobre el tema: "${topic}". Genera subnodos jerárquicos estructurados con parentId lógicos.`;
            
            const response = await generateGeminiResponse(promptContext, 'map', imageAttachment);
            setMapData(response);
            
            setIsGeneratingImage(true);
            const imgUrl = await generateImageWithGemini(`Conceptual abstract node graph structure, mind map of: ${response.titulo}, technical diagrams design`);
            setMapImage(imgUrl);
        } catch (error) {
            console.error(error);
            alert("Error al estructurar el mapa en MILKER IA.");
        } finally {
            setIsLoading(false);
            setIsGeneratingImage(false);
        }
    };

    const handleReadAloud = async () => {
        if (!mapData) return;
        if (isAudioPlaying) {
            audioRef.current?.pause();
            setIsAudioPlaying(false);
            return;
        }

        setIsAudioPlaying(true);
        const textToRead = `Mapa de ideas MILKER IA sobre: ${mapData.titulo}. Resumen introductorio: ${mapData.descripcion_general}. Nodos principales: ${mapData.nodos.map(n => `${n.titulo}: ${n.descripcion}`).join('. ')}`;
        
        const audioUrl = await generateTTSWithGemini(textToRead, selectedVoice);
        if (audioUrl) {
            audioRef.current = new Audio(audioUrl);
            audioRef.current.play();
            audioRef.current.onended = () => setIsAudioPlaying(false);
        } else {
            setIsAudioPlaying(false);
        }
    };

    const handleOpenEdit = (nodo) => {
        setEditingNode(nodo); 
        setNodeTitle(nodo.titulo); 
        setNodeDesc(nodo.descripcion); 
        setNodeColor(nodo.color || 'blue');
        setNodeDetails(nodo.detalles.join(', '));
    };

    const handleSaveEdit = () => {
        if (!mapData || !editingNode) return;
        const updatedNodos = mapData.nodos.map(n => 
            n.id === editingNode.id 
                ? { ...n, titulo: nodeTitle, descripcion: nodeDesc, color: nodeColor, detalles: nodeDetails.split(',').map(d => d.trim()).filter(Boolean) } 
                : n
        );
        setMapData({ ...mapData, nodos: updatedNodos }); 
        setEditingNode(null);
    };

    const handleAddNode = () => {
        if (!mapData) return;
        const nextId = mapData.nodos.length > 0 ? Math.max(...mapData.nodos.map(n => n.id)) + 1 : 1;
        const newNode = {
            id: nextId,
            titulo: 'Nuevo Concepto',
            descripcion: 'Haz clic en editar para personalizar la explicación.',
            color: 'blue',
            detalles: ['Clave 1'],
            parentId: null
        };
        setMapData({ ...mapData, nodos: [...mapData.nodos, newNode] });
    };

    const handleDeleteNode = (id) => {
        if (!mapData) return;
        setMapData({ ...mapData, nodos: mapData.nodos.filter(n => n.id !== id) });
    };

    const exportToMarkdown = () => {
        if (!mapData) return;
        let content = `# Mapa Conceptual: ${mapData.titulo}\n\n`;
        content += `${mapData.descripcion_general}\n\n`;
        mapData.nodos.forEach((n) => {
            content += `## [${n.color.toUpperCase()}] ${n.titulo}\n`;
            content += `${n.descripcion}\n`;
            n.detalles.forEach(d => { content += `- ${d}\n`; });
            content += `\n`;
        });
        const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${mapData.titulo.toLowerCase().replace(/ /g, "_")}_mapa_milker.md`;
        link.click();
    };

    return (
        <div className="flex flex-col h-full space-y-6 animate-in fade-in duration-500 text-left">
            <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-extrabold text-white flex items-center gap-2">
                        <Network className="text-blue-400" /> Pizarra de Mapas Conceptuales Pro
                    </h2>
                    <p className="text-slate-400">Genera diagramas estructurados inteligentes con edición inline, múltiples estilos y narración por voz.</p>
                </div>
                <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-2 rounded-xl shrink-0">
                    <span className="text-xs text-slate-400 px-2 font-medium">Voz del Tutor:</span>
                    <select 
                        value={selectedVoice} 
                        onChange={(e) => setSelectedVoice(e.target.value)} 
                        className="bg-slate-800 border-0 text-slate-200 text-xs rounded-lg p-1.5 px-2 focus:ring-1 focus:ring-blue-500 outline-none"
                    >
                        <option value="Zephyr">Zephyr (Corporativo)</option>
                        <option value="Puck">Puck (Alegre)</option>
                        <option value="Charon">Charon (Explicativo)</option>
                        <option value="Kore">Kore (Académico)</option>
                    </select>
                </div>
            </header>

            <Card className="flex flex-col gap-5 border border-blue-500/10 shadow-blue-500/5">
                <div className="flex flex-wrap gap-2.5">
                    {[
                        { id: 'conceptual', label: 'Estructura Conceptual' },
                        { id: 'mental', label: 'Mapa Radial Mental' },
                        { id: 'organigrama', label: 'Organigrama' },
                        { id: 'ishikawa', label: 'Fishbone (Ishikawa)' },
                    ].map(type => (
                        <button 
                            key={type.id}
                            onClick={() => setMapType(type.id)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${mapType === type.id ? 'bg-blue-600/10 border-blue-500/50 text-blue-400' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'}`}
                        >
                            {type.label}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Tema para estructurar diagramas..." icon={Sparkles} onKeyPress={(e) => e.key === 'Enter' && handleGenerateMap()} />
                    <div className="flex items-center gap-3">
                        <label className="flex-1 flex items-center justify-center border border-dashed border-slate-700 hover:border-blue-500/50 rounded-xl px-4 py-3 cursor-pointer bg-slate-950/40 text-sm text-slate-400 transition-all gap-2">
                            <Upload size={16} /> <span className="truncate font-medium">{imageAttachment ? imageAttachment.name : "Importar apuntes o foto de pizarra"}</span>
                            <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                        </label>
                        {imageAttachment && <Button variant="secondary" onClick={() => setImageAttachment(null)} className="py-3 px-3"><X size={16} className="text-red-400" /></Button>}
                    </div>
                </div>

                <Button onClick={handleGenerateMap} disabled={isLoading || (!topic && !imageAttachment)} variant="emerald">
                    {isLoading ? <><Loader2 className="animate-spin text-white" size={16}/> Mapeando Conocimiento...</> : 'Construir en MILKER IA'}
                </Button>
            </Card>

            <div className="flex-1 bg-slate-950 border border-slate-800 rounded-3xl relative overflow-y-auto p-6 min-h-[500px]">
                {isLoading ? (
                    <div className="h-full flex flex-col items-center justify-center text-blue-400">
                        <Loader2 size={48} className="animate-spin mb-4" />
                        <p className="font-bold">Procesando estructura de grafos...</p>
                        {isGeneratingImage && <p className="text-slate-500 text-xs mt-2">Creando ilustración espacial...</p>}
                    </div>
                ) : mapData ? (
                    <div className="flex flex-col items-center max-w-5xl mx-auto pb-10">
                        <div className="relative w-full flex flex-col items-center mb-10">
                            {mapImage && (
                                <div className="absolute top-0 left-0 w-full h-44 rounded-2xl overflow-hidden opacity-25 pointer-events-none">
                                    <img src={mapImage} alt="Fondo" className="w-full h-full object-cover blur-[1px]" />
                                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-950"></div>
                                </div>
                            )}
                            <div className="z-10 bg-slate-900/90 backdrop-blur-md border border-blue-500/30 p-6 rounded-2xl text-center max-w-xl mt-4 relative shadow-2xl">
                                <span className="bg-blue-500/10 text-blue-400 px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase border border-blue-500/20">{mapType} MILKER</span>
                                <h3 className="font-bold text-2xl mt-3 mb-2 text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-indigo-200">{mapData.titulo}</h3>
                                <p className="text-slate-300 text-sm mb-4 leading-relaxed">{mapData.descripcion_general}</p>
                                <Button variant="outline" onClick={handleAddNode} icon={Plus} className="mx-auto text-xs py-1.5">Añadir Concepto</Button>
                            </div>
                            <div className="w-0.5 h-10 bg-slate-800 mt-2"></div>
                        </div>

                        {/* Hierarchical Visual Renderings based on chosen map type */}
                        {mapType === 'organigrama' ? (
                            <div className="w-full flex flex-col items-center gap-6 z-10">
                                {/* Root Nodes */}
                                <div className="flex flex-wrap justify-center gap-6">
                                    {mapData.nodos.filter(n => !n.parentId).map(nodo => (
                                        <div key={nodo.id} className="flex flex-col items-center">
                                            <NodeCard nodo={nodo} handleOpenEdit={handleOpenEdit} handleDeleteNode={handleDeleteNode} />
                                            {/* Child Nodes Connector */}
                                            {mapData.nodos.some(c => c.parentId === nodo.id) && (
                                                <div className="flex flex-col items-center w-full">
                                                    <div className="w-0.5 h-6 bg-blue-500/40"></div>
                                                    <div className="flex flex-wrap gap-4 pt-1 justify-center relative border-t border-blue-500/20 px-4">
                                                        {mapData.nodos.filter(c => c.parentId === nodo.id).map(child => (
                                                            <div key={child.id} className="flex flex-col items-center">
                                                                <div className="w-0.5 h-4 bg-blue-500/40"></div>
                                                                <NodeCard nodo={child} handleOpenEdit={handleOpenEdit} handleDeleteNode={handleDeleteNode} />
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : mapType === 'ishikawa' ? (
                            <div className="w-full flex flex-col items-center justify-center relative z-10 py-6 overflow-x-auto">
                                {/* Fishbone layout */}
                                <div className="flex items-center min-w-[750px]">
                                    {/* Causes Left */}
                                    <div className="flex-1 grid grid-cols-2 gap-8 text-right pr-6">
                                        {mapData.nodos.filter((_, i) => i % 2 === 0).map(nodo => (
                                            <div key={nodo.id} className="relative flex flex-col items-end">
                                                <NodeCard nodo={nodo} handleOpenEdit={handleOpenEdit} handleDeleteNode={handleDeleteNode} />
                                                <div className="w-16 h-0.5 bg-rose-500/40 absolute -right-6 top-1/2 -rotate-12"></div>
                                            </div>
                                        ))}
                                    </div>
                                    
                                    {/* Backbone Axis Line */}
                                    <div className="w-[12%] h-1 bg-gradient-to-r from-rose-500 to-rose-400 relative flex items-center justify-end shrink-0">
                                        <div className="w-0 h-0 border-t-8 border-t-transparent border-b-8 border-b-transparent border-l-[16px] border-l-rose-500 absolute -right-3"></div>
                                    </div>

                                    {/* Causes Right (Effect Node) */}
                                    <div className="flex-1 grid grid-cols-2 gap-8 text-left pl-6">
                                        {mapData.nodos.filter((_, i) => i % 2 !== 0).map(nodo => (
                                            <div key={nodo.id} className="relative flex flex-col items-start">
                                                <NodeCard nodo={nodo} handleOpenEdit={handleOpenEdit} handleDeleteNode={handleDeleteNode} />
                                                <div className="w-16 h-0.5 bg-emerald-500/40 absolute -left-6 top-1/2 rotate-12"></div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* Standard Conceptual/Radial Grid connected beautifully */
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full z-10">
                                {mapData.nodos.map((nodo) => (
                                    <NodeCard key={nodo.id} nodo={nodo} handleOpenEdit={handleOpenEdit} handleDeleteNode={handleDeleteNode} />
                                ))}
                            </div>
                        )}
                        
                        {/* Audio Controls */}
                        <div className="fixed bottom-6 right-6 flex gap-3 z-30">
                            <Button onClick={exportToMarkdown} variant="outline" icon={Download} className="shadow-2xl bg-slate-900/80 backdrop-blur-sm">Exportar MD</Button>
                            <Button onClick={handleReadAloud} variant={isAudioPlaying ? "outline" : "purple"} className="shadow-2xl">
                                {isAudioPlaying ? <VolumeX size={16} /> : <Volume2 size={16} />}
                                {isAudioPlaying ? 'Silenciar' : 'Escuchar Resumen'}
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500">
                        <Network size={64} className="mb-4 text-slate-700" />
                        <h3 className="text-lg font-bold text-slate-300">Tu pizarra de ideas interactiva</h3>
                        <p className="text-xs text-center max-w-sm mt-1">Escribe tu tema y crea esquemas conceptuales interactivos descargables al instante.</p>
                    </div>
                )}
            </div>

            {/* Editing Node Modal */}
            {editingNode && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <Card className="w-full max-w-lg border border-slate-755 text-left">
                        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2"><Edit3 size={18} className="text-blue-400" /> Editar Nodo #{editingNode.id}</h3>
                        <div className="space-y-4 mb-6">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Título del Nodo</label>
                                <input 
                                    type="text" 
                                    value={nodeTitle} 
                                    onChange={(e) => setNodeTitle(e.target.value)} 
                                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Definición / Explicación</label>
                                <textarea 
                                    value={nodeDesc} 
                                    onChange={(e) => setNodeDesc(e.target.value)} 
                                    className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-white min-h-[100px] resize-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Color de Rama</label>
                                <select 
                                    value={nodeColor} 
                                    onChange={(e) => setNodeColor(e.target.value)} 
                                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-3 text-slate-200"
                                >
                                    <option value="blue">Azul (Estándar)</option>
                                    <option value="emerald">Verde (Resultado)</option>
                                    <option value="rose">Rosa (Falla / Alerta)</option>
                                    <option value="purple">Púrpura (Teoría)</option>
                                    <option value="amber">Ámbar (Importante)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5">Detalles / Atributos (Separados por coma)</label>
                                <input 
                                    type="text" 
                                    value={nodeDetails} 
                                    onChange={(e) => setNodeDetails(e.target.value)} 
                                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
                            <Button variant="ghost" onClick={() => setEditingNode(null)}>Cancelar</Button>
                            <Button variant="primary" onClick={handleSaveEdit}>Guardar Cambios</Button>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

// Map Subnode Helper Component
const NodeCard = ({ nodo, handleOpenEdit, handleDeleteNode }) => {
    let borderClass = "border-slate-800 hover:border-slate-700";
    let bgClass = "from-slate-900 to-slate-950";
    let accentText = "text-slate-400";
    
    if (nodo.color === 'emerald') { borderClass = "border-emerald-500/30 hover:border-emerald-400"; bgClass = "from-slate-900 via-slate-950 to-emerald-950/20"; accentText = "text-emerald-400"; }
    else if (nodo.color === 'rose') { borderClass = "border-rose-500/30 hover:border-rose-400"; bgClass = "from-slate-900 via-slate-950 to-rose-950/20"; accentText = "text-rose-400"; }
    else if (nodo.color === 'purple') { borderClass = "border-purple-500/30 hover:border-purple-400"; bgClass = "from-slate-900 via-slate-950 to-purple-950/20"; accentText = "text-purple-400"; }
    else if (nodo.color === 'amber') { borderClass = "border-amber-500/30 hover:border-amber-400"; bgClass = "from-slate-900 via-slate-950 to-amber-950/20"; accentText = "text-amber-400"; }
    else { borderClass = "border-blue-500/30 hover:border-blue-400"; bgClass = "from-slate-900 via-slate-950 to-blue-950/20"; accentText = "text-blue-400"; }

    return (
        <div className={`bg-gradient-to-br ${bgClass} border-2 ${borderClass} rounded-2xl p-5 w-full max-w-[280px] group relative flex flex-col hover:shadow-2xl hover:-translate-y-0.5 transition-all text-left`}>
            <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleOpenEdit(nodo)} className="p-1.5 bg-slate-800 hover:bg-slate-700 text-blue-400 rounded-lg"><Edit3 size={13} /></button>
                <button onClick={() => handleDeleteNode(nodo.id)} className="p-1.5 bg-slate-800 hover:bg-red-900/30 text-red-400 rounded-lg"><Trash2 size={13} /></button>
            </div>
            <div className="text-[9px] text-slate-500 font-bold mb-1 tracking-wider uppercase">CÓDIGO: {nodo.id}</div>
            <h4 className="font-extrabold text-white text-base mb-2 pr-12 group-hover:text-amber-400 transition-colors leading-tight">{nodo.titulo}</h4>
            <p className="text-slate-400 text-xs mb-4 leading-relaxed flex-grow">{nodo.descripcion}</p>
            
            <div className="space-y-1.5 mt-auto border-t border-slate-800/80 pt-3">
                {nodo.detalles?.map((detalle, dIdx) => (
                    <div key={dIdx} className="bg-slate-950/80 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 flex items-start gap-1.5 border border-slate-850">
                        <span className={`${accentText} font-extrabold mt-0.5`}>•</span>
                        <span>{detalle}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

// ============================================================================
// VIEW 4: SUMMARIZER (TEXT)
// ============================================================================

const SummariesView = () => {
    const [text, setText] = useState('');
    const [summary, setSummary] = useState(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleSummarize = async () => {
        if (!text.trim()) return;
        setIsLoading(true);
        try {
            const prompt = `Analiza el texto y crea un resumen estructurado para MILKER IA. Texto:\n\n${text}`;
            const result = await generateGeminiResponse(prompt, 'summary');
            setSummary(result);
        } catch (error) {
            console.error(error);
            alert("Error al sintetizar el texto.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full space-y-6 animate-in fade-in duration-500 text-left">
            <CustomHeader title="Sintetizador MILKER" subtitle="Sintetiza de manera precisa textos amplios o apuntes directamente." icon={FileText} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-grow min-h-[450px]">
                <Card className="flex flex-col h-full">
                    <h3 className="text-sm font-bold text-slate-400 mb-3 uppercase tracking-wider">Texto de Origen</h3>
                    <textarea 
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Pega tu ensayo, artículo, transcripción o apuntes de clase aquí..."
                        className="flex-grow bg-slate-950 border border-slate-800 rounded-2xl p-4 text-slate-300 focus:outline-none focus:border-amber-500 resize-none"
                    />
                    <Button onClick={handleSummarize} disabled={isLoading || !text} className="mt-4" icon={Sparkles}>
                        {isLoading ? 'Comprimiendo ideas...' : 'Analizar y Sintetizar'}
                    </Button>
                </Card>

                <Card className="flex flex-col h-full bg-gradient-to-br from-slate-900 to-amber-950/10 border-amber-500/20">
                    <h3 className="text-sm font-bold text-slate-400 mb-3 uppercase tracking-wider">Análisis Estructurado</h3>
                    <div className="flex-grow bg-slate-950/40 rounded-2xl border border-slate-850 p-6 overflow-y-auto custom-scrollbar">
                        {isLoading ? (
                            <div className="h-full flex flex-col items-center justify-center text-amber-400"><Loader2 className="animate-spin mb-3" size={32} /><span>Sintetizando ideas...</span></div>
                        ) : summary ? (
                            <div className="space-y-6">
                                <div>
                                    <h4 className="text-xl font-extrabold text-white">{summary.titulo}</h4>
                                    <div className="w-16 h-1 bg-amber-500 rounded-full mt-2"></div>
                                </div>
                                <ul className="space-y-3">
                                    {summary.puntos_clave.map((pt, i) => (
                                        <li key={i} className="flex gap-2 text-sm text-slate-300 leading-relaxed bg-slate-900/40 p-3 rounded-xl border border-slate-850"><Check className="text-green-400 shrink-0 mt-0.5" size={14} />{pt}</li>
                                    ))}
                                </ul>
                                <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 mt-4 text-sm text-slate-300 leading-relaxed">
                                    {summary.parrafo_final}
                                </div>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-slate-500"><FileText size={40} className="opacity-30 mb-2" /><p className="text-xs">Sin contenido procesado.</p></div>
                        )}
                    </div>
                </Card>
            </div>
        </div>
    );
};

// ============================================================================
// VIEW 4B: YOUTUBE VIDEO SUMMARY (RESTORED & IMPROVED!)
// ============================================================================

const VideoSummariesView = () => {
    const [videoUrl, setVideoUrl] = useState('');
    const [videoId, setVideoId] = useState('');
    const [summary, setSummary] = useState(null);
    const [isLoading, setIsLoading] = useState(false);

    // Extract Video ID
    useEffect(() => {
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
        const match = videoUrl.match(regExp);
        if (match && match[2].length === 11) {
            setVideoId(match[2]);
        } else {
            setVideoId('');
        }
    }, [videoUrl]);

    const handleSummarizeVideo = async () => {
        if (!videoId) {
            alert("Por favor ingresa un enlace de YouTube válido.");
            return;
        }
        setIsLoading(true);
        try {
            const prompt = `Crea un resumen de video educativo ultra detallado para el video de YouTube con ID: ${videoId}. 
            Por favor, deduce su contenido general de forma estructurada con secciones temáticas informativas y de alta calidad técnica.`;
            const result = await generateGeminiResponse(prompt, 'video-summary');
            setSummary(result);
        } catch (error) {
            console.error(error);
            alert("Error al procesar el resumen del video.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full space-y-6 animate-in fade-in duration-500 text-left">
            <CustomHeader title="Resumen de Video de YouTube" subtitle="Genera instantáneamente capítulos lógicos, ideas de fuerza y conclusiones analíticas." icon={Youtube} themeAccent="text-red-500" />

            <Card className="flex flex-col gap-4">
                <div className="flex flex-col md:flex-row gap-4 items-center">
                    <Input 
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="Pega aquí el enlace del video de YouTube (ej: https://www.youtube.com/watch?v=...)"
                        icon={Youtube}
                    />
                    <Button onClick={handleSummarizeVideo} disabled={isLoading || !videoId} variant="primary" className="bg-red-600 hover:bg-red-700 text-white w-full md:w-auto">
                        {isLoading ? <><Loader2 className="animate-spin text-white" size={16}/> Resumiendo...</> : 'Resumir Video'}
                    </Button>
                </div>

                {videoId && (
                    <div className="flex items-center gap-4 bg-slate-950 p-4 rounded-xl border border-slate-850 animate-in fade-in">
                        <div className="w-32 aspect-video rounded-lg overflow-hidden shrink-0 border border-slate-800">
                            <img src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`} alt="Thumbnail" className="w-full h-full object-cover" />
                        </div>
                        <div>
                            <h4 className="font-bold text-white text-sm">Video Detectado</h4>
                            <p className="text-xs text-slate-400 mt-1">Listo para que MILKER IA procese e indexe la información clave.</p>
                        </div>
                    </div>
                )}
            </Card>

            <div className="flex-1 min-h-[400px]">
                {isLoading ? (
                    <div className="h-full flex flex-col items-center justify-center text-red-500 py-16">
                        <Loader2 size={48} className="animate-spin mb-4" />
                        <p className="font-bold animate-pulse">Sintetizando el contenido del video...</p>
                    </div>
                ) : summary ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                        {/* Secciones del Video */}
                        <div className="lg:col-span-8 space-y-6">
                            <h3 className="text-xl font-black text-white">{summary.titulo_video}</h3>
                            <p className="text-slate-400 text-sm leading-relaxed">{summary.descripcion_corta}</p>
                            
                            <div className="space-y-4">
                                {summary.secciones.map((sec, idx) => (
                                    <Card key={idx} className="border-red-500/10 hover:border-red-500/20 transition-all text-left">
                                        <h4 className="text-md font-extrabold text-red-400 flex items-center gap-2 mb-2">
                                            <Play size={14} className="fill-red-500 text-red-500" /> {sec.titulo_seccion}
                                        </h4>
                                        <p className="text-sm text-slate-300 leading-relaxed mb-4">{sec.contenido_sintesis}</p>
                                        
                                        <div className="space-y-2 pl-4 border-l-2 border-slate-800">
                                            {sec.puntos_clave.map((pt, i) => (
                                                <div key={i} className="text-xs text-slate-400 flex items-start gap-2 leading-relaxed">
                                                    <span className="text-red-500 font-extrabold">•</span>
                                                    <span>{pt}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        </div>

                        {/* Conclusión Global */}
                        <div className="lg:col-span-4">
                            <Card className="bg-gradient-to-b from-slate-900 via-slate-950 to-red-950/10 border-red-500/20 h-full flex flex-col justify-between">
                                <div>
                                    <h4 className="text-lg font-black text-white flex items-center gap-2 mb-4">
                                        <Sparkles className="text-red-400" size={18} /> Conclusión Ejecutiva
                                    </h4>
                                    <p className="text-sm text-slate-300 leading-relaxed bg-red-900/10 p-4 rounded-xl border border-red-500/20">
                                        {summary.conclusión_global}
                                    </p>
                                </div>
                                <div className="mt-6 border-t border-slate-800/80 pt-4 text-xs text-slate-500">
                                    PROCESADO POR MILKER ENGINE v2.5
                                </div>
                            </Card>
                        </div>
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-700 bg-slate-900/10 rounded-3xl border border-slate-800 border-dashed py-24">
                        <Youtube size={64} className="mb-4 text-slate-700" />
                        <h3 className="text-lg font-bold text-slate-300">Análisis semántico de video</h3>
                        <p className="text-sm max-w-sm text-center mt-1">Pega una dirección URL de YouTube para comenzar el despliegue del resumen estructurado.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

// ============================================================================
// VIEW 5: STUDY CENTER (FLASHCARDS & QUIZZES)
// ============================================================================

const StudyCenterView = () => {
    const [topic, setTopic] = useState('');
    const [studyData, setStudyData] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [mode, setMode] = useState('flashcards');

    // Flashcard State
    const [cardIdx, setCardIdx] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);

    // Quiz State
    const [quizIdx, setQuizIdx] = useState(0);
    const [userAns, setUserAns] = useState(null);
    const [score, setScore] = useState(0);
    const [quizDone, setQuizDone] = useState(false);

    const handleGenerate = async () => {
        if (!topic.trim()) return;
        setIsLoading(true);
        try {
            const result = await generateGeminiResponse(`Crea flashcards y quiz de opción múltiple sobre: ${topic}`, 'study');
            setStudyData(result);
            setCardIdx(0); setIsFlipped(false); setQuizIdx(0); setUserAns(null); setScore(0); setQuizDone(false);
        } catch (error) {
            console.error(error);
            alert("Error al preparar el material.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full space-y-6 animate-in fade-in duration-500 text-left">
            <CustomHeader title="Estudio & Evaluación" subtitle="Autoevalúate con tarjetas interactivas de memoria y exámenes rápidos." icon={BookOpen} />

            <Card className="flex flex-col md:flex-row gap-4">
                <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Ej: Leyes de Newton, Geografía de Europa, Ácido Desoxirribonucleico..." icon={BrainCircuit} onKeyPress={(e) => e.key === 'Enter' && handleGenerate()} />
                <Button onClick={handleGenerate} disabled={isLoading || !topic} className="bg-amber-600 hover:bg-amber-700 text-slate-950">
                    {isLoading ? 'Creando kit...' : 'Generar Kit'}
                </Button>
            </Card>

            {studyData && (
                <div className="flex justify-center gap-2 bg-slate-900/60 p-1.5 rounded-xl border border-slate-850 self-center">
                    <button onClick={() => setMode('flashcards')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${mode === 'flashcards' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}>Flashcards</button>
                    <button onClick={() => setMode('quiz')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${mode === 'quiz' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}>Autoevaluación</button>
                </div>
            )}

            <div className="flex-1 flex flex-col items-center justify-center min-h-[400px]">
                {isLoading ? (
                    <div className="text-amber-400 flex flex-col items-center"><Loader2 size={40} className="animate-spin mb-3" /><span>Compilando material...</span></div>
                ) : studyData ? (
                    mode === 'flashcards' ? (
                        <div className="w-full max-w-xl text-center flex flex-col items-center gap-6">
                            <span className="text-xs text-slate-400 font-bold">Tarjeta {cardIdx + 1} de {studyData.flashcards.length}</span>
                            <div className="w-full h-72 perspective-1000 cursor-pointer" onClick={() => setIsFlipped(!isFlipped)}>
                                <div className={`relative w-full h-full duration-500 transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
                                    <div className="absolute inset-0 bg-slate-900 border-2 border-slate-800 rounded-2xl flex flex-col items-center justify-center text-center backface-hidden p-6">
                                        <HelpCircle size={32} className="text-amber-500 opacity-45 mb-4" />
                                        <p className="text-xl font-bold text-white leading-relaxed">{studyData.flashcards[cardIdx].pregunta}</p>
                                    </div>
                                    <div className="absolute inset-0 bg-gradient-to-br from-amber-950/40 to-slate-900 border-2 border-amber-500/30 rounded-2xl flex flex-col items-center justify-center text-center backface-hidden p-6 rotate-y-180">
                                        <CheckSquare size={32} className="text-green-400 opacity-45 mb-4" />
                                        <p className="text-lg font-bold text-amber-100 leading-relaxed">{studyData.flashcards[cardIdx].respuesta}</p>
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-4">
                                <Button variant="secondary" disabled={cardIdx === 0} onClick={() => { setCardIdx(cardIdx - 1); setIsFlipped(false); }}>Anterior</Button>
                                <Button variant="secondary" disabled={cardIdx === studyData.flashcards.length - 1} onClick={() => { setCardIdx(cardIdx + 1); setIsFlipped(false); }}>Siguiente</Button>
                            </div>
                        </div>
                    ) : (
                        <div className="w-full max-w-xl">
                            {!quizDone ? (
                                <Card className="border-amber-500/20">
                                    <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
                                        <span className="text-xs text-slate-400 font-bold">Pregunta {quizIdx + 1} de {studyData.quiz.length}</span>
                                        <span className="bg-amber-500/10 border border-amber-400/20 text-amber-400 text-xs px-3 py-1 rounded-full font-bold">Puntos: {score}</span>
                                    </div>
                                    <h4 className="text-xl font-bold text-white mb-6 leading-relaxed">{studyData.quiz[quizIdx].pregunta}</h4>
                                    <div className="space-y-3 mb-6">
                                        {studyData.quiz[quizIdx].opciones.map((op, i) => {
                                            const isCorrect = i === studyData.quiz[quizIdx].respuesta_correcta;
                                            const isSelected = userAns === i;
                                            let style = "bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-200";
                                            if (userAns !== null) {
                                                if (isCorrect) style = "bg-green-950/30 border-green-500 text-green-300";
                                                else if (isSelected) style = "bg-red-950/30 border-red-500 text-red-300";
                                                else style = "bg-slate-950 border-slate-900 text-slate-600 opacity-40";
                                            }
                                            return (
                                                <button key={i} disabled={userAns !== null} onClick={() => { setUserAns(i); if (isCorrect) setScore(s => s + 1); }} className={`w-full text-left p-4 rounded-xl border-2 transition-all text-sm font-medium ${style}`}>
                                                    {op}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {userAns !== null && (
                                        <div className="flex justify-end">
                                            <Button variant="primary" onClick={() => {
                                                if (quizIdx < studyData.quiz.length - 1) { setQuizIdx(quizIdx + 1); setUserAns(null); }
                                                else { setQuizDone(true); }
                                            }}>Siguiente</Button>
                                        </div>
                                    )}
                                </Card>
                            ) : (
                                <Card className="text-center py-10 border-amber-500/30">
                                    <Crown size={48} className="text-amber-400 mx-auto mb-4" />
                                    <h3 className="text-2xl font-bold text-white mb-1">¡Prueba Completada!</h3>
                                    <p className="text-slate-400 text-sm mb-6">Obtuviste {score} de {studyData.quiz.length} correctas.</p>
                                    <Button className="mx-auto" onClick={handleGenerate}>Intentar de nuevo</Button>
                                </Card>
                            )}
                        </div>
                    )
                ) : (
                    <div className="text-slate-600 flex flex-col items-center"><BookOpen size={48} className="opacity-30 mb-2" /><p className="text-xs">Genera un kit para comenzar.</p></div>
                )}
            </div>
            <style dangerouslySetInnerHTML={{__html: `
                .perspective-1000 { perspective: 1000px; }
                .transform-style-3d { transform-style: preserve-3d; }
                .backface-hidden { backface-visibility: hidden; }
                .rotate-y-180 { transform: rotateY(180deg); }
            `}} />
        </div>
    );
};

// ============================================================================
// VIEW 6: CHAT CONSULTOR
// ============================================================================

const ChatView = () => {
    const [messages, setMessages] = useState([{ role: 'model', text: '¡Hola! Bienvenido a MILKER IA. Estoy listo para ayudarte con tus tareas, organizar conceptos o responder cualquier consulta académica. ¿Qué tienes en mente?' }]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const endRef = useRef(null);

    useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

    const handleSend = async () => {
        if (!input.trim()) return;
        const msg = input; setInput('');
        setMessages(prev => [...prev, { role: 'user', text: msg }]);
        setIsLoading(true);
        try {
            const fullHistory = messages.map(m => `${m.role === 'user' ? 'Estudiante' : 'MILKER IA'}: ${m.text}`).join('\n');
            const res = await generateGeminiResponse(`${fullHistory}\nEstudiante: ${msg}\n\nResponde de forma clara.`);
            setMessages(prev => [...prev, { role: 'model', text: res }]);
        } catch {
            setMessages(prev => [...prev, { role: 'model', text: 'No pude procesar tu solicitud, intenta de nuevo.' }]);
        } finally { setIsLoading(false); }
    };

    return (
        <div className="flex flex-col h-full space-y-4 animate-in fade-in duration-500 max-w-4xl mx-auto w-full text-left">
            <CustomHeader title="Asistente Chat" subtitle="Tu tutor disponible las 24 horas del día." icon={MessageSquare} />
            <Card className="flex-1 flex flex-col p-0 overflow-hidden bg-slate-900/40 border-slate-800">
                <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                    {messages.map((m, i) => (
                        <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-1 font-bold ${m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'}`}>
                                    {m.role === 'user' ? 'U' : 'M'}
                                </div>
                                <div className={`p-4 rounded-2xl text-sm leading-relaxed ${m.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-800 text-slate-100 border border-slate-700/80 rounded-tl-none'}`}>
                                    {m.text.split('\n').map((ln, i) => <span key={i}>{ln}<br/></span>)}
                                </div>
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex justify-start">
                            <div className="p-4 bg-slate-800 border border-slate-700/80 rounded-2xl flex items-center gap-2"><Loader2 size={16} className="animate-spin text-rose-400" /><span>MILKER IA está redactando...</span></div>
                        </div>
                    )}
                    <div ref={endRef} />
                </div>
                <div className="p-4 bg-slate-950 border-t border-slate-850 flex gap-2">
                    <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Envía una pregunta..." onKeyPress={(e) => e.key === 'Enter' && handleSend()} />
                    <Button onClick={handleSend} disabled={isLoading || !input.trim()} className="bg-rose-600 hover:bg-rose-700"><Send size={16} /></Button>
                </div>
            </Card>
        </div>
    );
};

// ============================================================================
// VIEW 7: NETLIFY DEPLOYMENT EXPORTER (PREMIUM)
// ============================================================================

const NetlifyView = () => {
    const [copied, setCopied] = useState(false);

    const netlifyHtmlTemplate = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MILKER IA Pro - Plataforma Educativa</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
    </style>
</head>
<body class="bg-slate-950 text-slate-100 flex flex-col justify-center items-center min-h-screen">
    <div class="max-w-md w-full text-center p-8 bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl">
        <h1 class="text-3xl font-extrabold mb-2">MILKER IA Pro</h1>
        <p class="text-slate-400 text-sm mb-6">Despliegue Exitoso en Netlify</p>
        <div class="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl mb-6 font-bold text-sm">
            ✓ Plataforma Estática MILKER Lista
        </div>
        <p class="text-xs text-slate-500">Generado con MILKER IA Engine 2026</p>
    </div>
</body>
</html>`;

    const handleCopy = () => {
        const dummy = document.createElement("textarea");
        document.body.appendChild(dummy);
        dummy.value = netlifyHtmlTemplate;
        dummy.select();
        document.execCommand("copy");
        document.body.removeChild(dummy);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const downloadIndexHtml = () => {
        const blob = new Blob([netlifyHtmlTemplate], { type: 'text/html;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `index.html`;
        link.click();
    };

    return (
        <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-500 text-left">
            <CustomHeader title="Publicar en Netlify" subtitle="Exporta tus contenidos o toda la app y despliega con un clic." icon={Globe} />
            <Card className="space-y-6">
                <div className="space-y-2">
                    <h3 className="text-xl font-bold text-white">¿Cómo publicar tu material en Netlify?</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                        Netlify permite alojar archivos estáticos de forma totalmente gratuita y ultrarrápida. Sigue estos pasos para subir tus contenidos generados en MILKER IA:
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-slate-950 border border-slate-850 p-5 rounded-2xl space-y-3">
                        <div className="bg-blue-500/10 text-blue-400 w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm">1</div>
                        <h4 className="font-bold text-white">Descarga tu HTML</h4>
                        <p className="text-xs text-slate-400">Descarga el archivo empaquetado de tu contenido listo para la web.</p>
                    </div>
                    <div className="bg-slate-950 border border-slate-850 p-5 rounded-2xl space-y-3">
                        <div className="bg-emerald-500/10 text-emerald-400 w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm">2</div>
                        <h4 className="font-bold text-white">Ve a Netlify Drop</h4>
                        <p className="text-xs text-slate-400">Entra a <a href="https://app.netlify.com/drop" target="_blank" className="text-blue-400 underline font-bold">Netlify Drop</a> en tu navegador.</p>
                    </div>
                    <div className="bg-slate-950 border border-slate-850 p-5 rounded-2xl space-y-3">
                        <div className="bg-purple-500/10 text-purple-400 w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm">3</div>
                        <h4 className="font-bold text-white">Arrastra y Listo</h4>
                        <p className="text-xs text-slate-400">Arrastra el archivo index.html generado y tu sitio estará vivo al instante.</p>
                    </div>
                </div>

                <div className="border-t border-slate-850 pt-6 space-y-4">
                    <h4 className="font-bold text-white text-lg">Código del Paquete HTML Estático (MILKER Template)</h4>
                    <pre className="bg-slate-950 border border-slate-850 p-4 rounded-xl text-xs text-amber-300 overflow-x-auto max-h-48 custom-scrollbar font-mono">
                        {netlifyHtmlTemplate}
                    </pre>
                    <div className="flex gap-3">
                        <Button variant="outline" onClick={handleCopy} icon={copied ? Check : CheckSquare}>
                            {copied ? '¡Copiado!' : 'Copiar al portapapeles'}
                        </Button>
                        <Button variant="primary" onClick={downloadIndexHtml} icon={Download}>
                            Descargar index.html
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );
};

// ============================================================================
// MAIN APPLICATION SHELL
// ============================================================================

export default function App() {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const navItems = [
        { id: 'dashboard', icon: LayoutDashboard, label: 'Panel Principal' },
        { id: 'maps', icon: Network, label: 'Mapas de Ideas' },
        { id: 'presentations', icon: Presentation, label: 'Presentaciones' },
        { id: 'summaries', icon: FileText, label: 'Sintetizador' },
        { id: 'videos', icon: Youtube, label: 'Resumen de Video' },
        { id: 'study', icon: Layers, label: 'Evaluación' },
        { id: 'chat', icon: MessageSquare, label: 'Tutor Chat' },
        { id: 'netlify', icon: Globe, label: 'Publicar en Netlify' },
    ];

    return (
        <div className="flex h-screen bg-slate-950 text-slate-200 font-sans overflow-hidden selection:bg-amber-500/30">
            
            {/* Print Optimized Styles */}
            <style dangerouslySetInnerHTML={{ __html: `
                @media print {
                    body * { visibility: hidden; }
                    .print-container, .print-container * { visibility: visible; }
                    .print-container { position: absolute; left: 0; top: 0; width: 100% !important; max-width: 100% !important; }
                    aside, header, button, .print\\:hidden { display: none !important; }
                }
                .rotate-y-180 { transform: rotateY(180deg); }
                .perspective-1000 { perspective: 1000px; }
                .transform-style-3d { transform-style: preserve-3d; }
                .backface-hidden { backface-visibility: hidden; }
            `}} />

            {/* Sidebar Desktop */}
            <aside className="hidden md:flex flex-col w-64 bg-slate-900/40 border-r border-slate-800/80 backdrop-blur-xl shrink-0">
                <div className="p-6 flex items-center gap-3">
                    <div className="bg-gradient-to-br from-amber-500 to-indigo-600 p-2.5 rounded-2xl shadow-xl shadow-amber-500/10">
                        <Bot className="text-white w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="font-black text-xl text-white tracking-tight leading-none text-left">MILKER IA</h1>
                        <span className="text-[10px] text-amber-400 font-extrabold tracking-widest uppercase mt-1 block text-left">Premium Pro</span>
                    </div>
                </div>

                <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto py-4 custom-scrollbar">
                    <div className="text-[10px] font-extrabold text-slate-500 mb-4 px-3 uppercase tracking-wider text-left">HERRAMIENTAS</div>
                    {navItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl transition-all duration-300 text-sm font-bold ${
                                activeTab === item.id 
                                ? 'bg-amber-500/10 border border-amber-500/30 text-amber-400' 
                                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                            }`}
                        >
                            <item.icon size={18} className={activeTab === item.id ? 'text-amber-400' : ''} />
                            {item.label}
                        </button>
                    ))}
                </nav>

                <div className="p-4 border-t border-slate-850">
                    <div className="bg-gradient-to-r from-slate-900 to-slate-950 p-4 rounded-2xl border border-slate-800 shadow-inner flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700 font-bold text-sm text-white shrink-0">
                            M
                        </div>
                        <div className="flex-1 overflow-hidden text-left">
                            <div className="text-sm font-black text-white truncate">Milker Member</div>
                            <div className="text-xs text-amber-400 flex items-center gap-1 font-bold">
                                <Crown size={12} /> Plan Ilimitado
                            </div>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Mobile Header & Menu */}
            <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-slate-900/90 border-b border-slate-800 backdrop-blur-md z-50 flex items-center justify-between px-4">
                <div className="flex items-center gap-2">
                    <div className="bg-gradient-to-r from-amber-500 to-yellow-500 p-1.5 rounded-xl"><Bot className="text-slate-950 w-5 h-5" /></div>
                    <h1 className="font-black text-white text-lg">MILKER IA</h1>
                </div>
                <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="text-slate-300 p-2 bg-slate-800 rounded-xl">
                    {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
            </div>

            {isMobileMenuOpen && (
                <div className="md:hidden fixed inset-0 top-16 bg-slate-950/95 backdrop-blur-lg z-40 overflow-y-auto p-4 flex flex-col gap-2 animate-in slide-in-from-top-2">
                    {navItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }}
                            className={`flex items-center gap-3 px-4 py-4 rounded-xl text-base font-bold transition-colors ${
                                activeTab === item.id ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'text-slate-300 bg-slate-900/80'
                            }`}
                        >
                            <item.icon size={20} /> {item.label}
                        </button>
                    ))}
                </div>
            )}

            {/* Main Content Area */}
            <main className="flex-1 overflow-x-hidden overflow-y-auto bg-slate-950 pt-16 md:pt-0 relative custom-scrollbar">
                <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-blue-950/10 to-transparent pointer-events-none"></div>
                <div className="p-4 md:p-8 max-w-7xl mx-auto h-full relative z-10 flex flex-col">
                    
                    {/* Router / Views Switcher */}
                    {activeTab === 'dashboard' && <DashboardView setActiveTab={setActiveTab} />}
                    {activeTab === 'maps' && <MapsAdvancedView />}
                    {activeTab === 'presentations' && <PresentationsView />}
                    {activeTab === 'summaries' && <SummariesView />}
                    {activeTab === 'videos' && <VideoSummariesView />}
                    {activeTab === 'study' && <StudyCenterView />}
                    {activeTab === 'chat' && <ChatView />}
                    {activeTab === 'netlify' && <NetlifyView />}

                </div>
            </main>
        </div>
    );
}