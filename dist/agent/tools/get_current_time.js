export const getCurrentTimeTool = {
    definition: {
        type: 'function',
        function: {
            name: 'get_current_time',
            description: 'Get the current local time of the user',
            parameters: {
                type: 'object',
                properties: {
                    timezone: {
                        type: 'string',
                        description: 'Optional timezone (e.g., "Europe/Madrid", "UTC"). Defaults to the system local time if not provided.'
                    }
                },
                required: []
            }
        }
    },
    execute: ({ timezone }) => {
        try {
            if (timezone) {
                return new Date().toLocaleString('en-US', { timeZone: timezone });
            }
            return new Date().toString();
        }
        catch (e) {
            return new Date().toString();
        }
    }
};
