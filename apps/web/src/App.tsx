
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Connection,
  type Node,
  type NodeProps,
} from '@xyflow/react';

import {
  MousePointer2,
  StickyNote,
  Type,
  Square,
  Circle,
  Minus,
  Hand,
  Share2,
  Plus,
  MessageSquare,
  Sparkles,
  Trash2,
  Send,
  X,
} from 'lucide-react';

import {
  createEvaluationSession,
  getBoardObjects,
  createBoardObject,
  updateBoardObject,
  deleteBoardObject,
  type BoardObject,
  type BoardSession,
} from './services/board.service';

import {
  createCollaborationConnection,
  type CollaborationConnection,
} from './services/collaboration.service';

import '@xyflow/react/dist/style.css';
import './App.css';

type StickyData = {
  text: string;
  color?: string;
};

type StickyFlowNode = Node<StickyData, 'sticky'>;

type BoardComment = {
  id: string;
  board_id: string;
  object_id: string | null;
  author: string;
  content: string;
  created_at: string;
};

const STORAGE_NODES = 'mirro-nodes';
const STORAGE_EDGES = 'mirro-edges';
const STORAGE_SESSION = 'mirro-session';

// Production API URL with local development fallback
const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const initialNodes: StickyFlowNode[] = [
  {
    id: '1',
    type: 'sticky',
    position: { x: 100, y: 100 },
    data: { text: '🎯 Define project goals', color: '#FFE082' },
  },
  {
    id: '2',
    type: 'sticky',
    position: { x: 350, y: 100 },
    data: { text: '💡 Brainstorm ideas', color: '#A5D6A7' },
  },
  {
    id: '3',
    type: 'sticky',
    position: { x: 600, y: 100 },
    data: { text: '🚀 Build MVP', color: '#90CAF9' },
  },
  {
    id: '4',
    type: 'sticky',
    position: { x: 350, y: 300 },
    data: { text: '📋 User research and feedback', color: '#CE93D8' },
  },
];

const initialEdges = [
  { id: 'e1-2', source: '1', target: '2', animated: true },
  { id: 'e2-3', source: '2', target: '3', animated: true },
  { id: 'e2-4', source: '2', target: '4' },
];

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

function mapApiObjectToNode(object: BoardObject): StickyFlowNode {
  return {
    id: object.id,
    type: 'sticky',
    position: {
      x: object.x ?? 100,
      y: object.y ?? 100,
    },
    data: {
      text: object.text ?? '',
      color: object.color ?? '#FFE082',
    },
  };
}

function getNodePayload(node: StickyFlowNode) {
  return {
    text: node.data.text,
    x: node.position.x,
    y: node.position.y,
    color: node.data.color ?? '#FFE082',
  };
}

function getNodeSignature(node: StickyFlowNode) {
  return JSON.stringify(getNodePayload(node));
}

function StickyNoteNode({ id, data }: NodeProps<StickyFlowNode>) {
  const { updateNodeData, deleteElements } = useReactFlow();

  const handleDelete = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();

    try {
      const savedSession = localStorage.getItem(STORAGE_SESSION);

      if (!savedSession) {
        throw new Error('Board session not found');
      }

      const currentSession = JSON.parse(savedSession) as BoardSession;

      await deleteBoardObject(
        currentSession.board_id,
        id,
        currentSession.owner_token
      );

      deleteElements({ nodes: [{ id }] });
    } catch (error) {
      console.error('Deleting sticky note failed:', error);

      window.alert(
        error instanceof Error
          ? error.message
          : 'Failed to delete sticky note'
      );
    }
  };

  return (
    <div
      className="sticky-card"
      style={{ backgroundColor: data.color ?? '#FFE082' }}
    >
      <Handle type="target" position={Position.Top} />

      <textarea
        className="sticky-text nodrag"
        value={data.text}
        placeholder="Write your idea..."
        onChange={(event) =>
          updateNodeData(id, { text: event.target.value })
        }
        onKeyDown={(event) => event.stopPropagation()}
      />

      <button
        className="delete-note nodrag nopan"
        title="Delete sticky note"
        onMouseDown={(event) => event.stopPropagation()}
        onClick={handleDelete}
      >
        <Trash2 size={15} />
      </button>

      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = {
  sticky: StickyNoteNode,
};

function App() {
  const [nodes, setNodes, onNodesChange] =
    useNodesState<StickyFlowNode>([]);

  const [edges, setEdges, onEdgesChange] =
    useEdgesState(initialEdges);

  const [session, setSession] = useState<BoardSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [yjsReady, setYjsReady] = useState(false);

  const [comments, setComments] = useState<BoardComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentError, setCommentError] = useState('');

  const nodesRef = useRef<StickyFlowNode[]>([]);
  const collaborationRef = useRef<CollaborationConnection | null>(null);

  const lastSynced = useRef<Record<string, string>>({});
  const syncTimers = useRef<Record<string, number>>({});

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  // Initialize board session and load objects
  useEffect(() => {
    let cancelled = false;

    const initializeBoard = async () => {
      try {
        setError('');

        let currentSession = loadFromStorage<BoardSession | null>(
          STORAGE_SESSION,
          null
        );

        if (!currentSession) {
          currentSession = await createEvaluationSession();

          localStorage.setItem(
            STORAGE_SESSION,
            JSON.stringify(currentSession)
          );
        }

        if (cancelled) return;

        setSession(currentSession);

        const apiObjects = await getBoardObjects(
          currentSession.board_id,
          currentSession.owner_token
        );

        if (cancelled) return;

        if (apiObjects.length > 0) {
          const loadedNodes = apiObjects
            .filter((object) => object.type === 'sticky')
            .map(mapApiObjectToNode);

          loadedNodes.forEach((node) => {
            lastSynced.current[node.id] = getNodeSignature(node);
          });

          setNodes(loadedNodes);
        } else {
          const localNodes = loadFromStorage<StickyFlowNode[]>(
            STORAGE_NODES,
            initialNodes
          );

          const savedNodes: StickyFlowNode[] = [];

          for (const node of localNodes) {
            const created = await createBoardObject(
              currentSession.board_id,
              currentSession.owner_token,
              {
                type: 'sticky',
                data: {
                  text: node.data.text,
                  x: node.position.x,
                  y: node.position.y,
                  color: node.data.color ?? '#FFE082',
                  width: 200,
                  height: 150,
                },
              }
            );

            const savedNode = mapApiObjectToNode(created);

            savedNodes.push(savedNode);

            lastSynced.current[savedNode.id] =
              getNodeSignature(savedNode);
          }

          if (cancelled) return;

          setNodes(savedNodes);
        }

        setEdges(loadFromStorage(STORAGE_EDGES, initialEdges));
      } catch (err) {
        console.error('Board initialization failed:', err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to connect to backend'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    initializeBoard();

    return () => {
      cancelled = true;
    };
  }, [setNodes, setEdges]);

  // Connect to Yjs collaboration server
  useEffect(() => {
    if (!session || isLoading) return;

    let active = true;
    let synced = false;

    setYjsReady(false);

    const connection = createCollaborationConnection(
      session.board_id,
      session.owner_token
    );

    collaborationRef.current = connection;

    const { provider, stickyNotes } = connection;

    const handleRemoteChanges = () => {
      if (!active || !synced) return;

      const remoteNodes = Array.from(
        stickyNotes.values()
      ) as StickyFlowNode[];

      setNodes(remoteNodes);
    };

    const handleInitialSync = () => {
      if (!active || synced) return;

      const remoteNodes = Array.from(
        stickyNotes.values()
      ) as StickyFlowNode[];

      if (remoteNodes.length > 0) {
        remoteNodes.forEach((node) => {
          lastSynced.current[node.id] = getNodeSignature(node);
        });

        setNodes(remoteNodes);
      } else {
        connection.document.transact(() => {
          nodesRef.current.forEach((node) => {
            stickyNotes.set(node.id, node);
          });
        });
      }

      synced = true;
      setYjsReady(true);
      setError('');
    };

    stickyNotes.observe(handleRemoteChanges);
    provider.on('synced', handleInitialSync);

    return () => {
      active = false;

      stickyNotes.unobserve(handleRemoteChanges);
      provider.off('synced', handleInitialSync);

      provider.destroy();
      connection.document.destroy();

      collaborationRef.current = null;
      setYjsReady(false);
    };
  }, [session, isLoading, setNodes]);

  // Save nodes locally
  useEffect(() => {
    if (isLoading) return;

    localStorage.setItem(STORAGE_NODES, JSON.stringify(nodes));
  }, [nodes, isLoading]);

  // Save edges locally
  useEffect(() => {
    if (isLoading) return;

    localStorage.setItem(STORAGE_EDGES, JSON.stringify(edges));
  }, [edges, isLoading]);

  // Sync local node changes to Yjs
  useEffect(() => {
    if (!yjsReady || !collaborationRef.current) return;

    const { document, stickyNotes } = collaborationRef.current;

    document.transact(() => {
      const currentIds = new Set(nodes.map((node) => node.id));

      nodes.forEach((node) => {
        const existing = stickyNotes.get(node.id);

        if (JSON.stringify(existing) !== JSON.stringify(node)) {
          stickyNotes.set(node.id, node);
        }
      });

      Array.from(stickyNotes.keys()).forEach((id) => {
        if (!currentIds.has(id)) {
          stickyNotes.delete(id);
        }
      });
    });
  }, [nodes, yjsReady]);

  // Sync node changes with backend API
  useEffect(() => {
    if (isLoading || !session) return;

    nodes.forEach((node) => {
      const signature = getNodeSignature(node);

      if (lastSynced.current[node.id] === signature) {
        return;
      }

      window.clearTimeout(syncTimers.current[node.id]);

      syncTimers.current[node.id] = window.setTimeout(async () => {
        try {
          await updateBoardObject(
            session.board_id,
            node.id,
            session.owner_token,
            getNodePayload(node)
          );

          lastSynced.current[node.id] = signature;
          setError('');
        } catch (err) {
          console.error('Object update failed:', err);

          setError(
            err instanceof Error
              ? err.message
              : 'Failed to sync sticky note'
          );
        }
      }, 600);
    });
  }, [nodes, session, isLoading]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      Object.values(syncTimers.current).forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, []);

  // Add sticky note
  const addStickyNote = async () => {
    if (!session || isLoading) return;

    try {
      const position = {
        x: 200 + Math.random() * 300,
        y: 200 + Math.random() * 250,
      };

      const created = await createBoardObject(
        session.board_id,
        session.owner_token,
        {
          type: 'sticky',
          data: {
            text: '',
            ...position,
            color: '#FFE082',
            width: 200,
            height: 150,
          },
        }
      );

      const newNode = mapApiObjectToNode(created);

      lastSynced.current[newNode.id] = getNodeSignature(newNode);

      setNodes((currentNodes) => [...currentNodes, newNode]);

      setError('');
    } catch (err) {
      console.error('Creating sticky note failed:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Failed to create sticky note'
      );
    }
  };

  // Fetch comments
  const fetchComments = async () => {
    if (!session) return;

    try {
      setCommentsLoading(true);
      setCommentError('');

      const response = await fetch(
        `${API_BASE_URL}/boards/${session.board_id}/comments`,
        {
          headers: {
            Authorization: `Bearer ${session.owner_token}`,
          },
        }
      );

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || 'Failed to load comments');
      }

      const result = await response.json();
      setComments(result.comments ?? []);
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'Unable to load comments'
      );
    } finally {
      setCommentsLoading(false);
    }
  };

  // Add comment
  const addComment = async () => {
    if (!session || !commentText.trim()) return;

    try {
      setCommentError('');

      const response = await fetch(
        `${API_BASE_URL}/boards/${session.board_id}/comments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.owner_token}`,
          },
          body: JSON.stringify({
            content: commentText.trim(),
            author: 'Geetha',
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to add comment');
      }

      setCommentText('');

      await fetchComments();
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'Unable to add comment'
      );
    }
  };

  // Delete comment
  const removeComment = async (commentId: string) => {
    if (!session) return;

    try {
      setCommentError('');

      const response = await fetch(
        `${API_BASE_URL}/boards/${session.board_id}/comments/${commentId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${session.owner_token}`,
          },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to delete comment');
      }

      await fetchComments();
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'Unable to delete comment'
      );
    }
  };

  // Connect notes
  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((currentEdges) =>
        addEdge(connection, currentEdges)
      );
    },
    [setEdges]
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">M</div>
          <span>mirro</span>
        </div>

        <div className="board-info">
          <h2>Product Brainstorm</h2>
          <span>Workspace / Product team</span>
        </div>

        <div className="top-actions">
          <div className="avatars">
            <span>G</span>
            <span>S</span>
            <span>R</span>
          </div>

          <button className="invite-button">
            <Share2 size={16} />
            Share
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="left-sidebar">
          <p className="tool-heading">TOOLS</p>

          <button className="tool-button active">
            <MousePointer2 />
            <span>Select</span>
          </button>

          <button className="tool-button">
            <Hand />
            <span>Hand</span>
          </button>

          <div className="tool-divider" />

          <button
            className="tool-button"
            onClick={addStickyNote}
            disabled={isLoading || !session}
          >
            <StickyNote />
            <span>Sticky note</span>
          </button>

          <button className="tool-button">
            <Type />
            <span>Text</span>
          </button>

          <button className="tool-button">
            <Square />
            <span>Rectangle</span>
          </button>

          <button className="tool-button">
            <Circle />
            <span>Ellipse</span>
          </button>

          <button className="tool-button">
            <Minus />
            <span>Connector</span>
          </button>

          <div className="tool-divider" />

          <button className="tool-button ai-tool">
            <Sparkles />
            <span>AI assistant</span>
          </button>

          <button
            className={`tool-button ${showComments ? 'active' : ''}`}
            onClick={() => {
              const nextState = !showComments;
              setShowComments(nextState);

              if (nextState) {
                void fetchComments();
              }
            }}
          >
            <MessageSquare />
            <span>Comments</span>
          </button>
        </aside>

        <section className="canvas-area">
          <div className="canvas-label">
            <div>
              <strong>Product Brainstorm</strong>

              <span>
                {isLoading
                  ? 'Connecting to backend...'
                  : error
                    ? `Sync error: ${error}`
                    : yjsReady
                      ? 'Realtime collaboration connected'
                      : 'Connecting realtime collaboration...'}
              </span>
            </div>
          </div>

          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            fitView
            minZoom={0.2}
            maxZoom={2}
            deleteKeyCode={null}
          >
            <Background color="#d9dce5" gap={24} size={1} />
            <Controls />
            <MiniMap />
          </ReactFlow>

          <div className="zoom-label">
            <Plus size={14} />
            Drag notes to move · Connect handles to link
          </div>

          {showComments && (
            <div className="comments-panel">
              <div className="comments-header">
                <strong>
                  <MessageSquare size={17} />
                  Comments ({comments.length})
                </strong>

                <button
                  className="close-comments"
                  onClick={() => setShowComments(false)}
                  title="Close comments"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="comments-list">
                {commentsLoading ? (
                  <p className="comments-empty">Loading comments...</p>
                ) : comments.length === 0 ? (
                  <p className="comments-empty">
                    No comments yet. Start a discussion!
                  </p>
                ) : (
                  comments.map((comment) => (
                    <div className="comment-item" key={comment.id}>
                      <div className="comment-content">
                        <strong>{comment.author}</strong>
                        <p>{comment.content}</p>
                        <small>
                          {new Date(comment.created_at).toLocaleString()}
                        </small>
                      </div>

                      <button
                        className="delete-comment"
                        onClick={() => removeComment(comment.id)}
                        title="Delete comment"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {commentError && (
                <p className="comment-error">{commentError}</p>
              )}

              <div className="comment-input">
                <input
                  type="text"
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      void addComment();
                    }
                  }}
                  placeholder="Write a comment..."
                  maxLength={2000}
                />

                <button
                  onClick={() => void addComment()}
                  disabled={!commentText.trim() || commentsLoading}
                  title="Send comment"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
