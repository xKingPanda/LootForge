import {defineConfig} from 'vite';
import vinext from 'vinext';
import tailwindcss from '@tailwindcss/postcss';
import {buildInfo} from './scripts/build-info.mjs';
export default defineConfig(({command})=>({define:{__LOOT_BUILD__:JSON.stringify(buildInfo(process.cwd(), command, 'Local production'))},css:{postcss:{plugins:[tailwindcss()]}},plugins:[vinext()],server:{host:'127.0.0.1',forwardConsole:false}}));
