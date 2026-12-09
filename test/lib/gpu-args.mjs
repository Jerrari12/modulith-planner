/* THE BROWSER SUITES ON A REAL GPU (2026-12-09, node0's self-hosted runner: tools/node0-runner/README.md).
   Headless Chrome on Linux draws WebGL on SwiftShader unless told otherwise. E2E_GPU=vulkan (set in node0's runner
   environment, nowhere else) adds ANGLE's Vulkan backend, which reaches the NVIDIA GPU.
   ⚠ ONLY --use-angle=vulkan, NOT ALSO --enable-features=Vulkan, though Chrome's own headless-GPU guide lists both. That
   feature moves Chrome's compositor onto Vulkan too; headless has no window for it ("Failed to initialize vulkan surface"),
   and the fallback took every live WebGL context with it: the old viewer lost its context ~35 ms after creating it, threw in
   its listener (js/main.js partView) and stayed black. Without the feature: the same NVIDIA renderer and no loss.
   E2E_SOFT=1 (e2e/workspaces.mjs) still wins: its --disable-gpu comes after these. */
export const gpuArgs = () => (process.env.E2E_GPU === 'vulkan' ? ['--use-angle=vulkan'] : []);
