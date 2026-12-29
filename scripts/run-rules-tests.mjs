import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Executa os testes de segurança de firestore.rules e storage.rules
 * dentro do Firebase Emulator Suite.
 * Se o Java não estiver no PATH no Windows, detecta automaticamente
 * o JDK 21 embutido do Android Studio (JBR) ou instalações comuns.
 */
const env = { ...process.env };
const isWin = process.platform === 'win32';

function hasJavaInPath() {
  const res = spawnSync(isWin ? 'where' : 'which', ['java'], { stdio: 'ignore' });
  return res.status === 0;
}

if (isWin && !hasJavaInPath()) {
  const candidates = [
    'C:\\Program Files\\Android\\Android Studio\\jbr\\bin',
    'C:\\Program Files\\Eclipse Adoptium\\jdk-21\\bin',
    'C:\\Program Files\\Java\\jdk-21\\bin'
  ];
  for (const binDir of candidates) {
    if (fs.existsSync(path.join(binDir, 'java.exe'))) {
      env.PATH = `${binDir};${env.PATH || ''}`;
      env.JAVA_HOME = path.dirname(binDir);
      console.log(`[Rules Tests] Java 21 detectado automaticamente em: ${env.JAVA_HOME}`);
      break;
    }
  }
}

const innerCmd = 'npx vitest run --config vitest.rules.config.js';
const result = isWin
  ? spawnSync(
      `firebase.cmd emulators:exec --project demo-celebre-rules-test --only firestore,storage "${innerCmd}"`,
      { stdio: 'inherit', env, shell: true }
    )
  : spawnSync(
      'firebase',
      ['emulators:exec', '--project', 'demo-celebre-rules-test', '--only', 'firestore,storage', innerCmd],
      { stdio: 'inherit', env }
    );

process.exit(result.status ?? 1);
