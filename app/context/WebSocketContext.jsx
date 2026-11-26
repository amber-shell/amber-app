'use client';

import React, {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    useRef,
} from 'react';
import { getTelegramInitData } from '@/app/utils/telegram';

const WebSocketContext = createContext(null);

const PING_INTERVAL_MS = 25000;   // keep the connection alive (proxies and tunnels drop "silent" sockets)
const MAX_BACKOFF_MS = 15000;
const AUTH_FAILED_CODE = 4401;    // the server closed the socket because of invalid initData

export const WebSocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);   // true only AFTER successful authorisation
    const [lastMessage, setLastMessage] = useState(null);

    const wsRef = useRef(null);
    const reconnectTimerRef = useRef(null);
    const pingTimerRef = useRef(null);
    const shouldReconnectRef = useRef(true);
    const attemptsRef = useRef(0);
    const connectWsRef = useRef(null);   // so timers call the current version of connectWs

    const clearReconnectTimer = () => {
        if (reconnectTimerRef.current) {
            clearTimeout(reconnectTimerRef.current);
            reconnectTimerRef.current = null;
        }
    };

    const clearPingTimer = () => {
        if (pingTimerRef.current) {
            clearInterval(pingTimerRef.current);
            pingTimerRef.current = null;
        }
    };

    const scheduleReconnect = () => {
        if (!shouldReconnectRef.current) return;
        if (document.visibilityState !== 'visible') return;

        clearReconnectTimer();

        // Exponential backoff: 1s, 2s, 4s, 8s, 15s, 15s...
        const delay = Math.min(1000 * 2 ** attemptsRef.current, MAX_BACKOFF_MS);
        attemptsRef.current += 1;

        console.log(`[WS] Reconnecting in ${delay} ms...`);
        reconnectTimerRef.current = setTimeout(() => {
            connectWsRef.current?.();
        }, delay);
    };

    const connectWs = useCallback(() => {
        if (typeof window === 'undefined') return;

        // Do not connect in the background
        if (document.visibilityState !== 'visible') return;

        const current = wsRef.current;
        if (
            current &&
            (current.readyState === WebSocket.CONNECTING ||
                current.readyState === WebSocket.OPEN)
        ) {
            console.log('[WS] Connection already exists');
            return;
        }

        // Cannot authorise without initData (the Telegram script may not have loaded yet)
        const initData = getTelegramInitData();
        if (!initData) {
            console.warn('[WS] initData is empty, not connecting yet');
            scheduleReconnect();
            return;
        }

        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const apiHost = process.env.NEXT_PUBLIC_API_URL
            ? new URL(process.env.NEXT_PUBLIC_API_URL).host
            : 'localhost:8000';
        const wsUrl = `${wsProtocol}//${apiHost}/ws`;

        console.log('[WS] Connecting:', wsUrl);

        try {
            const ws = new WebSocket(wsUrl);
            wsRef.current = ws;

            ws.onopen = () => {
                if (wsRef.current !== ws) return;
                // Authorisation in the first message. Until the "authenticated" answer we treat the connection as down.
                // Fresh initData is taken right here, in case it was updated.
                ws.send(JSON.stringify({ type: 'auth', initData: getTelegramInitData() }));
            };

            ws.onmessage = (event) => {
                if (wsRef.current !== ws) return;

                let data;
                try {
                    data = JSON.parse(event.data);
                } catch (error) {
                    console.error('[WS] JSON parsing error:', error);
                    return;
                }

                if (data.event === 'authenticated') {
                    console.log('[WS] Authenticated');
                    attemptsRef.current = 0;
                    setSocket(ws);
                    setIsConnected(true);   // the page refetches from here

                    clearPingTimer();
                    pingTimerRef.current = setInterval(() => {
                        if (ws.readyState === WebSocket.OPEN) ws.send('ping');
                    }, PING_INTERVAL_MS);
                    return;
                }

                console.log('[WS] Message received:', data);
                setLastMessage(data);
            };

            ws.onerror = (error) => {
                console.error('[WS] Error:', error);
                // Reconnection is handled by onclose
            };

            ws.onclose = (event) => {
                console.log('[WS] Closed:', event.code, event.reason);

                // The old socket must not change the new one's state
                if (wsRef.current !== ws) {
                    console.log('[WS] Ignoring outdated socket');
                    return;
                }

                wsRef.current = null;
                clearPingTimer();
                setSocket(null);
                setIsConnected(false);

                // Authorisation failed: endless retries make no sense
                if (event.code === AUTH_FAILED_CODE) {
                    console.error('[WS] Auth failed (initData invalid or expired), not reconnecting');
                    return;
                }

                scheduleReconnect();
            };
        } catch (error) {
            console.error('[WS] Failed to create connection:', error);
            scheduleReconnect();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    connectWsRef.current = connectWs;

    const disconnectWs = useCallback(() => {
        console.log('[WS] Disconnecting...');

        clearReconnectTimer();
        clearPingTimer();

        const ws = wsRef.current;

        // Clear the reference first so this socket's onclose does not touch the new one's state
        wsRef.current = null;

        setSocket(null);
        setIsConnected(false);

        if (ws) {
            try {
                if (
                    ws.readyState === WebSocket.CONNECTING ||
                    ws.readyState === WebSocket.OPEN
                ) {
                    ws.close(1000, 'App backgrounded');
                }
            } catch (error) {
                console.error('[WS] Disconnect error:', error);
            }
        }
    }, []);

    // Lifecycle: connect on open, disconnect in the background, reconnect when restored
    useEffect(() => {
        shouldReconnectRef.current = true;
        attemptsRef.current = 0;

        console.log('[WS] Provider mounted');
        connectWs();

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                console.log('[WS] App moved to background');
                disconnectWs();
            } else {
                console.log('[WS] App returned to foreground');
                attemptsRef.current = 0;
                connectWs();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            console.log('[WS] Provider unmounted');
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            shouldReconnectRef.current = false;
            disconnectWs();
        };
    }, [connectWs, disconnectWs]);

    const sendMessage = useCallback((data) => {
        const ws = wsRef.current;
        if (ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(data));
        } else {
            console.warn('[WS] Cannot send: socket is not connected');
        }
    }, []);

    return (
        <WebSocketContext.Provider
            value={{ socket, isConnected, lastMessage, sendMessage }}
        >
            {children}
        </WebSocketContext.Provider>
    );
};

export const useWebSocket = () => useContext(WebSocketContext);
