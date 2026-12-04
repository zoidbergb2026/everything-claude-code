// Point d'entrée esbuild : expose le SDK officiel Anthropic au WebView.
import Anthropic from '@anthropic-ai/sdk';
window.Anthropic = Anthropic;
