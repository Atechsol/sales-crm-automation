
const Store = createContext(null);

function StoreProvider({ children }) {
    const [leads, setLeads] = useState([]);
    const [selectedLead, setSelectedLead] = useState(null);
    const [view, setView] = useState('leads');   // leads | import
    const [loading, setLoading] = useState(false);
    const [toasts, setToasts] = useState([]);
    const wsRef = useRef(null);

    // ── Leads ──────────────────────────────────────────────────────────────────
    const fetchLeads = useCallback(async (filters = {}) => {
        setLoading(true);
        try {
            const data = await window.API.getLeads(filters);
            setLeads(data);
        } catch (e) {
            addToast('error', 'Failed to load leads', e?.detail || '');
        } finally {
            setLoading(false);
        }
    }, []);

    const refreshLead = useCallback(async (id) => {
        try {
            const data = await window.API.getLead(id);
            setLeads(prev => prev.map(l => l.id === id ? data : l));
            setSelectedLead(data);
        } catch { }
    }, []);

    // ── Toasts ─────────────────────────────────────────────────────────────────
    const addToast = useCallback((type, title, message = '') => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, type, title, message }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 5000);
    }, []);

    const removeToast = useCallback((id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    // ── WebSocket ──────────────────────────────────────────────────────────────
    const connectWS = useCallback(() => {
        if (wsRef.current) return;
        const ws = new WebSocket('ws://localhost:8000/ws/notifications');
        ws.onmessage = (e) => {
            try {
                const msg = JSON.parse(e.data);
                if (msg.type === 'reminder') {
                    addToast('reminder', `Follow up: ${msg.name}`, msg.message);
                    fetchLeads();
                }
            } catch { }
        };
        ws.onclose = () => {
            wsRef.current = null;
            setTimeout(connectWS, 3000);
        };
        wsRef.current = ws;
    }, [addToast, fetchLeads]);

    return React.createElement(Store.Provider, {
        value: {
            leads, setLeads, fetchLeads, refreshLead,
            selectedLead, setSelectedLead,
            view, setView,
            loading,
            toasts, addToast, removeToast,
            connectWS,
        }
    }, children);
}

window.StoreProvider = StoreProvider;
window.useStore = () => useContext(Store);