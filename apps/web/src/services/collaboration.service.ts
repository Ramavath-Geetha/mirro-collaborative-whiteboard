
import * as Y from 'yjs';
import { HocuspocusProvider } from '@hocuspocus/provider';

const WEBSOCKET_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:1234';

export interface CollaborationConnection {
    document: Y.Doc;
    provider: HocuspocusProvider;
    stickyNotes: Y.Map<unknown>;
}

export const createCollaborationConnection = (
    boardId: string,
    token: string
): CollaborationConnection => {
    const document = new Y.Doc();

    const provider = new HocuspocusProvider({
        url: WEBSOCKET_URL,
        name: boardId,
        document,
        token,
    });

    const stickyNotes = document.getMap<unknown>('sticky-notes');

    return {
        document,
        provider,
        stickyNotes,
    };
};
