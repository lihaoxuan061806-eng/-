const projectImages = (folder, width) => Array.from({ length: 4 }, (_, index) => ({
  src: '/projects/' + folder + '/detail-' + (index + 1) + '.webp',
  width,
  height: 8192,
}))

const bEndDetailImages = Array.from({ length: 4 }, (_, index) => ({
  src: '/b-end-detail-' + (index + 1) + '.jpg',
  width: 2174,
  height: 8192,
}))

export const works = [
  { id: 1, title: '“GlobeTrekker”旅行APP设计', cat: 'APP DESIGN', year: '2026', bg: '#1a0505',
    img: '/app-design-thumb.webp', mockup: '/app-design-popup.png',
    detailImages: projectImages('globetrekker', 1668), tags: ['旅行产品', '移动端体验', '视觉规范'] },
  { id: 2, title: '“晏棠春”品牌设计', cat: 'BRAND DESIGN', year: '2025', bg: '#0a0a14', img: '/projects/brand/cover.webp', detailImg: '/work-2.jpg', mockup: '/brand-mockup.png', tags: ['品牌Logo', '品牌延展', '品牌规范'] },
  { id: 3, title: '“中国算力大会”活动宣传设计', cat: 'PUBLICITY DESIGN', year: '2025', bg: '#0a0d0a', img: '/projects/publicity/cover.webp', detailImg: '/h5-publicity.png', mockup: '/h5-publicity-mockup.png', tags: ['H5设计', '海报设计', '场景建模'] },
  { id: 4, title: '“绒球球”IP形象设计', cat: 'IP DESIGN', year: '2025', bg: '#0f0a0f', img: '/projects/ip/cover.webp', detailImg: '/ip-design.png', mockup: '/ip-mockup.png', tags: ['形象设计', '营销海报', '人物周边'] },
  { id: 5, title: '“光溯·莲韵”车载HMI设计', cat: 'HMI DESIGN', year: '2026', bg: '#080b10',
    img: '/projects/lotus-hmi/cover.webp', mockup: '/projects/lotus-hmi/preview.webp', mockupWidth: '70%',
    detailImages: projectImages('lotus-hmi', 2068), tags: ['车载 HMI', '智能语音', '座舱中控'] },
  { id: 6, title: '“知聘”B端设计', cat: 'B-END DESIGN', year: '2026', bg: '#081014', img: '/b-end-design-thumb.jpg', mockup: '/b-end-popup.png', detailImages: bEndDetailImages, tags: ['B端产品', '企业服务', '界面设计'] },
  { id: 7, title: '“共读”读书APP设计', cat: 'APP DESIGN', bg: '#d8ad3c',
    img: '/projects/co-reading/cover.webp', mockup: '/projects/co-reading/preview.webp', mockupWidth: '70%',
    detailImages: projectImages('co-reading', 1427), tags: ['阅读应用', '移动端体验', '设计系统'] },
  { id: 8, title: '“滇行志”插画设计', cat: 'ILLUSTRATION', bg: '#161a37',
    img: '/projects/yunnan/cover.webp', mockup: '/projects/yunnan/preview.webp', mockupWidth: '70%',
    detailImages: projectImages('yunnan', 1473), tags: ['地标插画', '人物设计', '文创延展'] },
]
