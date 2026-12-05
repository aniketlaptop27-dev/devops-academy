// Adds the icon and version information to the launcher exe (pure JS, no Windows needed).
const fs = require('fs')
const ResEdit = require('resedit')
const [, , exePath, icoPath] = process.argv
const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath))
const res = ResEdit.NtExecutableResource.from(exe)
const ico = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath))
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, ico.icons.map((i) => i.data))
const vi = ResEdit.Resource.VersionInfo.createEmpty()
vi.setFileVersion(1, 0, 0, 0, 1033)
vi.setProductVersion(1, 0, 0, 0, 1033)
vi.setStringValues({ lang: 1033, codepage: 1200 }, {
  FileDescription: 'DevOps Academy launcher',
  ProductName: 'DevOps Academy',
  CompanyName: 'Aniket Durve (personal build)',
  LegalCopyright: 'MIT License',
  OriginalFilename: 'DevOps Academy.exe',
  FileVersion: '1.0.0',
  ProductVersion: '1.0.0',
})
vi.outputToResourceEntries(res.entries)
res.outputResource(exe)
fs.writeFileSync(exePath, Buffer.from(exe.generate()))
console.log('stamped', exePath)
