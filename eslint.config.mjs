import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: ['.next/**', 'node_modules/**', 'lib/generated/**', 'coverage/**', 'next-env.d.ts', 'dist/**', 'launcher/*.cjs', 'tools/**'] },
]

export default config
