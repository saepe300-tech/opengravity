import * as fs from 'fs/promises';
export const readFileTool = {
    definition: {
        type: 'function',
        function: {
            name: 'read_file',
            description: 'Read the contents of a local file by providing its absolute path. Returns the file contents as text. Only use this if the user explicitly asks you to read a file or if you need to inspect code/text to answer a request.',
            parameters: {
                type: 'object',
                properties: {
                    absolutePath: {
                        type: 'string',
                        description: 'The absolute full path to the file to read on the mac filesystem (e.g. /Users/name/Documents/file.txt)'
                    }
                },
                required: ['absolutePath']
            }
        }
    },
    execute: async ({ absolutePath }) => {
        try {
            // Check if file exists and get stats
            const stats = await fs.stat(absolutePath);
            if (!stats.isFile()) {
                return `Error: path is not a file: ${absolutePath}`;
            }
            // Limit file reading to prevent flooding the LLM context (e.g., 30KB limit)
            const MAX_FILE_SIZE = 30 * 1024;
            if (stats.size > MAX_FILE_SIZE) {
                // Read only the first part of the file
                const fileHandle = await fs.open(absolutePath, 'r');
                const buffer = Buffer.alloc(MAX_FILE_SIZE);
                const { bytesRead } = await fileHandle.read(buffer, 0, MAX_FILE_SIZE, 0);
                await fileHandle.close();
                return buffer.toString('utf-8', 0, bytesRead) + `\n\n[WARNING: File was too large. Content has been truncated to the first ${MAX_FILE_SIZE} bytes.]`;
            }
            else {
                // Read entire file
                const content = await fs.readFile(absolutePath, 'utf-8');
                return content;
            }
        }
        catch (error) {
            if (error.code === 'ENOENT') {
                return `Error: File not found at path: ${absolutePath}`;
            }
            return `Error reading file ${absolutePath}: ${error.message}`;
        }
    }
};
