// Classic worker. The MediaPipe WASM loader uses importScripts.
let face,
  hand,
  priorHand = null,
  handTime = -Infinity
async function init() {
  const { FilesetResolver, FaceLandmarker, HandLandmarker } = await import('/vision/vision_bundle.mjs')
  const wasm = await FilesetResolver.forVisionTasks('/vision/wasm')
  const options = (key) => ({
    baseOptions: { modelAssetPath: '/models/' + key + '.task', delegate: 'CPU' },
    runningMode: 'VIDEO',
  })
  face = await FaceLandmarker.createFromOptions(wasm, {
    ...options('face'),
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  })
  hand = await HandLandmarker.createFromOptions(wasm, { ...options('hand'), numHands: 1 })
  postMessage({ type: 'ready' })
}
onmessage = async ({ data: { type, image, t, withHand } }) => {
  try {
    if (type === 'init') return await init()
    const result = face.detectForVideo(image, t)
    const m = result.facialTransformationMatrixes?.[0]?.data
    const blend = result.faceBlendshapes[0]?.categories
    let info = null
    if (m && blend) {
      const b = Object.fromEntries(blend.map((c) => [c.categoryName, c.score]))
      info = {
        yaw: Math.atan2(m[8], m[10]),
        pitch: Math.atan2(-m[9], Math.hypot(m[8], m[10])),
        roll: Math.atan2(m[1], m[0]),
        b,
      }
    }
    if (!withHand) priorHand = null
    else if (t - handTime >= 60) {
      const h = hand.detectForVideo(image, t)
      priorHand = h.landmarks[0] || null
      handTime = t
    }
    postMessage({ type: 'pose', info, hand: priorHand })
  } catch (e) {
    postMessage({ type: 'error', message: e.message || String(e) })
  } finally {
    image?.close()
  }
}
