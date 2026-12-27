
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export interface BoardSession {
    board_id: string;
    board_name: string;
    owner_token: string;
    editor_token: string;
    commenter_token: string;
    viewer_token: string;
}

export interface BoardObject {
    id: string;
    board_id: string;
    type: string;
    text?: string;
    x?: number;
    y?: number;
    color?: string;
    width?: number;
    height?: number;
}

export interface CreateBoardObject {
    type: string;
    data: {
        text?: string;
        x?: number;
        y?: number;
        color?: string;
        width?: number;
        height?: number;
    };
}

export interface UpdateBoardObject {
    text?: string;
    x?: number;
    y?: number;
    color?: string;
    width?: number;
    height?: number;
}

const getHeaders = (token: string) => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
});

// Create evaluation session
export const createEvaluationSession =
    async (): Promise<BoardSession> => {
        const response = await fetch(`${API_BASE_URL}/eval/session`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                name: 'Mirro Product Brainstorm',
            }),
        });

        if (!response.ok) {
            throw new Error(`Failed to create session: ${response.status}`);
        }

        return response.json() as Promise<BoardSession>;
    };

// Get all board objects
export const getBoardObjects = async (
    boardId: string,
    token: string
): Promise<BoardObject[]> => {
    const response = await fetch(
        `${API_BASE_URL}/boards/${boardId}/objects`,
        {
            method: 'GET',
            headers: getHeaders(token),
        }
    );

    if (!response.ok) {
        throw new Error(`Failed to fetch objects: ${response.status}`);
    }

    const result: { objects: BoardObject[] } = await response.json();
    return result.objects;
};

// Create a board object
export const createBoardObject = async (
    boardId: string,
    token: string,
    payload: CreateBoardObject
): Promise<BoardObject> => {
    const response = await fetch(
        `${API_BASE_URL}/boards/${boardId}/objects`,
        {
            method: 'POST',
            headers: getHeaders(token),
            body: JSON.stringify(payload),
        }
    );

    if (!response.ok) {
        throw new Error(`Failed to create object: ${response.status}`);
    }

    return response.json() as Promise<BoardObject>;
};

// Update a board object
export const updateBoardObject = async (
    boardId: string,
    objectId: string,
    token: string,
    payload: UpdateBoardObject
): Promise<BoardObject> => {
    const response = await fetch(
        `${API_BASE_URL}/boards/${boardId}/objects/${objectId}`,
        {
            method: 'PATCH',
            headers: getHeaders(token),
            body: JSON.stringify(payload),
        }
    );

    if (!response.ok) {
        throw new Error(`Failed to update object: ${response.status}`);
    }

    return response.json() as Promise<BoardObject>;
};

// Delete a board object
export const deleteBoardObject = async (
    boardId: string,
    objectId: string,
    token: string
): Promise<void> => {
    const response = await fetch(
        `${API_BASE_URL}/boards/${boardId}/objects/${objectId}`,
        {
            method: 'DELETE',
            headers: getHeaders(token),
        }
    );

    if (!response.ok) {
        throw new Error(`Failed to delete object: ${response.status}`);
    }
};
