import process from 'node:process';

const endpoints = [
  ['web live', `http://127.0.0.1:${process.env.WEB_HOST_PORT || 3000}/api/health/live`],
  ['web ready', `http://127.0.0.1:${process.env.WEB_HOST_PORT || 3000}/api/health/ready`],
  ['Java scheduling', `http://127.0.0.1:${process.env.JAVA_HOST_PORT || 8081}/actuator/health`],
  ['Dawki workflow', `http://127.0.0.1:${process.env.DAWKI_HOST_PORT || 8082}/health`],
  ['Dawki ML', `http://127.0.0.1:${process.env.DAWKI_ML_HOST_PORT || 8083}/health`],
  ['governed retrieval', `http://127.0.0.1:${process.env.RETRIEVAL_HOST_PORT || 8000}/health`],
];

let failed = false;
for (const [name, url] of endpoints) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const body = await response.text();
    console.log(`${response.ok ? 'PASS' : 'FAIL'} ${name} (${response.status}) ${body.slice(0, 240)}`);
    if (!response.ok) failed = true;
  } catch (error) {
    failed = true;
    console.error(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failed) process.exitCode = 1;
