#!/usr/bin/env node
/**
 * 本地编译后打包绿色版 zip —— 供 build_exe.bat / build_ocr.bat 调用。
 *
 *   node scripts/pack-portable.js lightweight   # exe 单文件 → zip
 *   node scripts/pack-portable.js ocr           # exe + models/ → zip
 *
 * 只打包 target/release 里「本次编译出的」exe，不触发编译，也不改 CI 的 4 产物约定。
 * 产物中文名复用 scripts/build-all.js 的 FINAL_FILES（命名唯一来源）。
 * 用 Windows 自带 tar.exe(bsdtar) 打包：不依赖 PowerShell / console codepage，
 * zip 内一级目录用 ASCII 名，避免中文目录名在解压工具里乱码。
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const {
  DIST, VERSION, FINAL_FILES,
  TARGET_RELEASE, MODELS_SRC, EXE_NAME,
  verifyModels,
} = require('./build-all.js');

const ASCII_PRODUCT = 'TicketChan';
const TAR = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');

const flavor = (process.argv[2] || '').toLowerCase();
if (!['lightweight', 'ocr'].includes(flavor)) {
  console.error('用法: node scripts/pack-portable.js <lightweight|ocr> [--exe <path>]');
  process.exit(1);
}

// --exe <path> 仅用于验证/复用其它来源的 exe，正常编译流程不用传
const exeFlag = process.argv.indexOf('--exe');
const exe = exeFlag > -1
  ? path.resolve(process.argv[exeFlag + 1])
  : path.join(TARGET_RELEASE, EXE_NAME);

if (!fs.existsSync(exe)) {
  console.error(`未找到编译产物: ${exe}\n请先运行对应的编译脚本。`);
  process.exit(1);
}
if (!fs.existsSync(TAR)) {
  console.error(`未找到 ${TAR}（Windows 10 1803+ 自带），无法打包 zip。`);
  process.exit(1);
}

const isOcr = flavor === 'ocr';
const zipName = isOcr
  ? FINAL_FILES.ocrPortable
  : FINAL_FILES.lwPortable.replace(/\.exe$/i, '.zip');
const zipPath = path.join(DIST, zipName);
const innerDir = `${ASCII_PRODUCT}_${VERSION}_${isOcr ? 'OCR' : 'portable'}`;

fs.mkdirSync(DIST, { recursive: true });
const tmpDir = path.join(DIST, `_pack_tmp_${Date.now()}`);
const contentDir = path.join(tmpDir, innerDir);
fs.mkdirSync(contentDir, { recursive: true });

try {
  // zip 内 exe 保留原始文件名 ticketchan.exe（应用内更新按此名取内层 exe）
  fs.copyFileSync(exe, path.join(contentDir, EXE_NAME));
  if (isOcr) {
    verifyModels();
    fs.cpSync(MODELS_SRC, path.join(contentDir, path.basename(MODELS_SRC)), { recursive: true });
  }

  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  execFileSync(TAR, ['-a', '-c', '-f', zipPath, '-C', tmpDir, innerDir], { stdio: 'inherit' });

  const sizeMB = (fs.statSync(zipPath).size / 1024 / 1024).toFixed(1);
  console.log(`\n绿色版 zip: ${zipPath} (${sizeMB} MB)`);
  console.log(`内容: ${innerDir}/${EXE_NAME}${isOcr ? ` + ${innerDir}/models/` : ''}\n`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
