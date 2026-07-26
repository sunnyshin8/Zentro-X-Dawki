import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const allowedEnvironmentTemplates = new Set([".env.example", "env.example"]);
const prohibitedFileExtensions = new Set([
  ".jks",
  ".key",
  ".keystore",
  ".log",
  ".p12",
  ".pem",
  ".pfx",
]);
const prohibitedExactPaths = new Set(["build_log.txt"]);

const credentialPatterns = [
  {
    name: "Google API key",
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    name: "Cyborg API key",
    pattern: /\bcyborg_[0-9A-Fa-f]{24,}\b/g,
  },
  {
    name: "GitHub token",
    pattern:
      /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{50,}\b/g,
  },
  {
    name: "AWS access key",
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  },
  {
    name: "Private key material",
    pattern: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g,
  },
  {
    name: "Gmail app password",
    pattern:
      /\b(?:EMAIL_PASSWORD|SMTP_PASSWORD)\s*=\s*["']?[a-z]{4}(?:\s+[a-z]{4}){3}\b/gi,
  },
];

function repositoryFiles() {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean)
    .filter((file) => {
      try {
        return statSync(file).isFile();
      } catch {
        return false;
      }
    });
}

function isPrivateEnvironmentFile(file) {
  const base = path.basename(file);
  if (allowedEnvironmentTemplates.has(base)) {
    return false;
  }
  return base === ".env" || base.startsWith(".env.");
}

const findings = [];

for (const file of repositoryFiles()) {
  const normalized = file.replaceAll("\\", "/");
  const extension = path.extname(file).toLowerCase();

  if (
    prohibitedExactPaths.has(normalized) ||
    prohibitedFileExtensions.has(extension) ||
    isPrivateEnvironmentFile(file)
  ) {
    findings.push({ file: normalized, line: 0, rule: "prohibited sensitive file" });
    continue;
  }

  const content = readFileSync(file);
  if (content.includes(0)) {
    continue;
  }

  const text = content.toString("utf8");
  for (const { name, pattern } of credentialPatterns) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const line = text.slice(0, match.index).split("\n").length;
      findings.push({ file: normalized, line, rule: name });
    }
  }
}

if (findings.length > 0) {
  console.error("Repository secret scan failed. Potential exposures:");
  for (const finding of findings) {
    const location = finding.line > 0 ? `${finding.file}:${finding.line}` : finding.file;
    console.error(`- ${location} (${finding.rule})`);
  }
  console.error("Matched credential values are intentionally not printed.");
  process.exit(1);
}

console.log("Repository secret scan passed: no prohibited files or known credential formats found.");
