import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'src/app/shared/api/generated/**', 'public/**'] },
  {
    files: ['src/**/*.ts'],
    extends: [...tseslint.configs.recommended, ...angular.configs.tsRecommended],
    processor: angular.createProcessor(),
  },
  {
    // SPEC-03-AC-4 / ADR-0007: the shell and the shared mode pill use native elements and custom CSS, no Angular Material.
    files: ['src/app/shell/**/*.ts', 'src/app/shared/mode/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['@angular/material', '@angular/material/*'], message: 'The shell does not use Angular Material (ADR-0007).' }] }] },
  },
  {
    files: ['src/**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
  },
);
