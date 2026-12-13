// One version for rig files, output defaults and browser storage.
export const rigVersion = 12
export const fileStem = 'LinF-v' + rigVersion
export const storageKey = 'lin-rig-v' + rigVersion
export function storedRig() {
  for (let i = rigVersion; i >= 4; i--) {
    const source = localStorage.getItem('lin-rig-v' + i)
    if (source != null) return JSON.parse(source)
  }
  return null
}
