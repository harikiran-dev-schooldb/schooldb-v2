// Synthetic cross-platform compatibility fixture. No database, network or persisted private key.
import fs from 'node:fs/promises';
import { encryptContactDelivery } from '../src/features/contact-access/delivery-crypto.ts';
const [inputPath, outputPath] = process.argv.slice(2);
const { publicKeyJwk, binding } = JSON.parse(await fs.readFile(inputPath, 'utf8'));
await fs.writeFile(outputPath, JSON.stringify({ binding, ...await encryptContactDelivery({ publicKeyJwk, binding, value: 'Synthetic contact fixture' }) }));
