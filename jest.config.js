const moduleNameMapper = { '^@/(.*)$': '<rootDir>/src/$1' };

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'unit',
      preset: 'jest-expo/node',
      moduleNameMapper,
      testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts'],
      testPathIgnorePatterns: ['/node_modules/', '\\.integration\\.test\\.ts$'],
    },
    {
      displayName: 'integration',
      preset: 'jest-expo/node',
      moduleNameMapper,
      testMatch: ['<rootDir>/src/**/__tests__/**/*.integration.test.ts'],
    },
    {
      displayName: 'ui',
      preset: 'jest-expo/ios',
      moduleNameMapper,
      setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
      testMatch: ['<rootDir>/src/**/__tests__/**/*.test.tsx', '<rootDir>/tests/**/*.test.tsx'],
    },
  ],
};
