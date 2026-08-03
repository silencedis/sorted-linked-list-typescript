import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        coverage: {
            exclude: ['src/**/*.test.ts'],
            include: ['src/**/*.ts'],
            provider: 'v8',
            reporter: ['text', 'json-summary'],
            thresholds: {
                branches: 85,
                functions: 100,
                lines: 95,
                statements: 95,
            },
        },
        environment: 'node',
        include: ['src/**/*.test.ts'],
    },
});
