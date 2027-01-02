// Cloudflare static asset delivery with a server-side owner gate.
import {cloudConfig} from '../dist/cloud-config.js';
import {studioRequest} from './studio-access.js';
export default {fetch(request,env){return studioRequest(request,env,cloudConfig)}};
