var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
/** The reading server's address, always with https:// (Vercel's setting was saved without it) and no trailing slash. */
function serverAddress(raw) {
    var url = (raw !== null && raw !== void 0 ? raw : '').trim().replace(/\/+$/, '');
    if (!url)
        return '';
    return /^https?:\/\//.test(url) ? url : "https://".concat(url);
}
/** Shown in the admin dashboard: the day of the build on the web, the App Store's "1.0 (1)" on the iPhone. */
function appVersion(mode) {
    if (process.env.IPHONE_UPDATE)
        return process.env.IPHONE_UPDATE; // scripts/iphone-update.mjs: "1.0 update 31 Dec 17.12"
    var xcode = 'ios/App/App.xcodeproj/project.pbxproj';
    if (mode === 'ios' && existsSync(xcode)) {
        var read = function (name) { var _a; return (_a = readFileSync(xcode, 'utf8').match(new RegExp("".concat(name, " = \"?([\\w.]+)")))) === null || _a === void 0 ? void 0 : _a[1]; };
        var _a = [read('MARKETING_VERSION'), read('CURRENT_PROJECT_VERSION')], version = _a[0], build = _a[1];
        if (version && build)
            return "".concat(version, " (").concat(build, ")");
    }
    return new Date().toISOString().slice(0, 10);
}
export default defineConfig(function (_a) {
    var _b;
    var mode = _a.mode;
    var env = __assign(__assign({}, loadEnv(mode, process.cwd(), 'VITE_')), process.env);
    return {
        plugins: [react()],
        define: {
            'import.meta.env.VITE_BACKEND_URL': JSON.stringify(serverAddress(env.VITE_BACKEND_URL)),
            'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion(mode)),
            // The iPhone app only takes an update that is newer than itself. Not on the web, where it would change every file name.
            'import.meta.env.VITE_BUILT_AT': JSON.stringify(mode === 'ios' ? (_b = process.env.IPHONE_BUILT_AT) !== null && _b !== void 0 ? _b : String(Math.floor(Date.now() / 1000)) : ''),
        },
        build: {
            rollupOptions: {
                output: {
                    // Kept apart from our own code: they rarely change, so after an update people only fetch what is new
                    manualChunks: function (id) {
                        return /node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react'
                            // Not the part for notifications: src/lib/firebase.ts fetches that one only when it is needed
                            : /node_modules\/(@firebase|firebase|idb)\/(?!messaging|installations)/.test(id) ? 'firebase'
                                : undefined;
                    },
                },
            },
        },
        // Listen on IPv4 and IPv6 so http://127.0.0.1 also answers; src/main.tsx then moves it to
        // localhost, the only local name Firebase Auth allows for Google sign-in.
        server: { host: true },
    };
});
