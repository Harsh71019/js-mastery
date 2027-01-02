import fs from 'node:fs'
import path from 'node:path'
import { buildOpenApiSpec } from './spec'

const outputPath = path.resolve(__dirname, '../../../docs/openapi.json')

const main = (): void => {
  const spec = buildOpenApiSpec()
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, `${JSON.stringify(spec, null, 2)}\n`, 'utf8')
  const pathCount = Object.keys(spec.paths).length
  const schemaCount = Object.keys(spec.components.schemas).length
  process.stdout.write(
    `Generated OpenAPI ${spec.openapi} spec at ${outputPath} (${pathCount} paths, ${schemaCount} schemas)\n`,
  )
}

main()
