// Generates the bundled placeholder portrait (profile/assets/avatar.jpg).
// Replace it with your own photo: clear face, plain bright background.
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
<rect width="800" height="800" fill="#F6F1EA"/>
<path d="M80 800 C90 640 220 590 400 590 C580 590 710 640 720 800 Z" fill="#332324"/>
<rect x="348" y="500" width="104" height="130" rx="44" fill="#C68E70"/>
<ellipse cx="400" cy="356" rx="166" ry="196" fill="#D9A07A"/>
<circle cx="236" cy="380" r="30" fill="#C68E70"/>
<circle cx="564" cy="380" r="30" fill="#C68E70"/>
<path d="M222 322 C206 160 288 96 400 96 C524 96 598 170 578 330 C558 286 536 250 496 228 C438 246 350 244 296 218 C262 248 238 282 222 322 Z" fill="#241616"/>
<path d="M240 300 C250 196 314 136 400 136 C486 136 550 196 560 300 C540 250 500 206 458 196 C430 228 370 228 342 196 C300 206 260 250 240 300 Z" fill="#2E1C1C"/>
<path d="M300 348 C324 332 352 332 372 344" fill="none" stroke="#2B1A19" stroke-width="15" stroke-linecap="round"/>
<path d="M428 344 C448 332 476 332 500 348" fill="none" stroke="#2B1A19" stroke-width="15" stroke-linecap="round"/>
<ellipse cx="336" cy="386" rx="24" ry="19" fill="#221313"/>
<ellipse cx="464" cy="386" rx="24" ry="19" fill="#221313"/>
<circle cx="342" cy="380" r="6" fill="#FBF3EC"/>
<circle cx="470" cy="380" r="6" fill="#FBF3EC"/>
<path d="M400 402 C392 436 386 456 400 466 C410 473 422 470 430 460" fill="none" stroke="#A56A52" stroke-width="10" stroke-linecap="round"/>
<path d="M348 512 C372 532 428 532 452 512" fill="none" stroke="#7A3B34" stroke-width="13" stroke-linecap="round"/>
<path d="M294 500 C314 492 334 496 348 508" fill="none" stroke="#C68E70" stroke-width="0"/>
<path d="M212 442 C228 466 244 482 262 492" fill="none" stroke="#C68E70" stroke-width="8" stroke-linecap="round" opacity=".55"/>
<path d="M588 442 C572 466 556 482 538 492" fill="none" stroke="#C68E70" stroke-width="8" stroke-linecap="round" opacity=".55"/>
</svg>`;

const out = join(here, 'assets', 'avatar.jpg');
await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toFile(out);
console.log(`Sample portrait written: ${out}`);
