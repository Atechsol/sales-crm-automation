function ToastContainer() {
    const { toasts, removeToast } = window.useStore();

    const icons = { reminder: '🔔', success: '✅', error: '❌', info: 'ℹ️' };

    return React.createElement('div', { className: 'toast-wrap' },
        toasts.map(t =>
            React.createElement('div', { key: t.id, className: `toast toast-${t.type}` },
                React.createElement('span', { className: 'toast-icon' }, icons[t.type] || '🔔'),
                React.createElement('div', { className: 'toast-body' },
                    React.createElement('div', { className: 'toast-title' }, t.title),
                    t.message && React.createElement('div', { className: 'toast-msg' }, t.message),
                ),
                React.createElement('button', { className: 'toast-close', onClick: () => removeToast(t.id) }, '×'),
            )
        )
    );
}

window.ToastContainer = ToastContainer;