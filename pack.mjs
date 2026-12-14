import { packager } from '@electron/packager'

const [folder] = await packager({
  dir: '.', name: 'Orbit', out: 'release', overwrite: true,
  platform: 'win32', arch: 'x64', asar: true,
  icon: 'ui/Orbit.ico',
  ignore: [/^\/(node_modules|release|lesson|tests|docs|\.github|shots)(\/|$)/,
    /^\/(pack\.mjs|README\.md|RELEASE\.md|package-lock\.json|SHA256SUMS\.txt)$/,
    /\.(tar\.gz|zip)$/]
})
console.log('Built in', folder)
