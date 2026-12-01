import type { NodeCategory, NodeDefinition, PortType } from '../types/workflow';

export interface SampleImageItem {
  id: string;
  label: string;
  url: string;
  description: string;
}

export const SAMPLE_IMAGES: SampleImageItem[] = [
  {
    id: 'architecture',
    label: '暮光建筑展馆',
    url: '/src/assets/images/studio_architecture_1796091081993.jpg',
    description: '清水混凝土与暖色玻璃倒影',
  },
  {
    id: 'botanical',
    label: '暗调静物陶瓶',
    url: '/src/assets/images/botanical_still_life_1796091089849.jpg',
    description: '哑光黑陶与尤加利叶光影',
  },
  {
    id: 'obsidian',
    label: '黑曜石流体金属',
    url: '/src/assets/images/abstract_liquid_metal_1796091084430.jpg',
    description: '拉丝钛金与暗色流体质感',
  },
];

export const PORT_TYPE_META: Record<
  PortType,
  { label: string; shortLabel: string; color: string; ring: string }
> = {
  IMAGE: {
    label: '图像',
    shortLabel: 'IMG',
    color: '#38BDF8',
    ring: 'rgba(56, 189, 248, 0.35)',
  },
  TEXT: {
    label: '文本',
    shortLabel: 'TXT',
    color: '#34D399',
    ring: 'rgba(52, 211, 153, 0.35)',
  },
  NUMBER: {
    label: '数值',
    shortLabel: 'NUM',
    color: '#FBBF24',
    ring: 'rgba(251, 191, 36, 0.35)',
  },
  COLOR: {
    label: '色彩',
    shortLabel: 'CLR',
    color: '#F472B6',
    ring: 'rgba(244, 114, 182, 0.35)',
  },
  DATA: {
    label: '数据',
    shortLabel: 'JSON',
    color: '#A78BFA',
    ring: 'rgba(167, 139, 250, 0.35)',
  },
  ANY: {
    label: '通用',
    shortLabel: 'ANY',
    color: '#94A3B8',
    ring: 'rgba(148, 163, 184, 0.35)',
  },
};

export const CATEGORY_META: Record<
  NodeCategory,
  { label: string; accent: string; order: number }
> = {
  image: { label: '图像与画布', accent: '#38BDF8', order: 1 },
  composite: { label: '滤镜与合成', accent: '#F472B6', order: 2 },
  text: { label: '文本与模板', accent: '#34D399', order: 3 },
  logic: { label: '数值与逻辑', accent: '#FBBF24', order: 4 },
  data: { label: '数据与预览', accent: '#A78BFA', order: 5 },
};

export const NODE_DEFINITIONS: NodeDefinition[] = [
  // 1. 图像与画布
  {
    type: 'image_source',
    title: '画布图像源',
    category: 'image',
    description: '载入内置精选素材、程序化几何画面或本地上传图片，输出标准图像流。',
    width: 248,
    inputs: [],
    outputs: [
      { id: 'image', label: '图像输出', type: 'IMAGE' },
      { id: 'info', label: '图像元信息', type: 'DATA' },
    ],
    params: [
      {
        key: 'preset',
        label: '素材来源',
        control: 'image-preset',
        defaultValue: 'architecture',
        options: [
          { value: 'architecture', label: '暮光建筑展馆' },
          { value: 'botanical', label: '暗调静物陶瓶' },
          { value: 'obsidian', label: '黑曜石流体金属' },
          { value: 'procedural', label: '程序化渐变网格' },
          { value: 'custom', label: '自定义上传图片' },
        ],
      },
      {
        key: 'customDataUrl',
        label: '自定义图像数据',
        control: 'text',
        defaultValue: '',
        inspectorOnly: true,
      },
    ],
  },
  {
    type: 'color_grade',
    title: '色彩与滤镜',
    category: 'composite',
    description: '对输入图像执行真实 Canvas 像素级曝光、对比度、饱和度与色相调色。',
    width: 262,
    inputs: [
      { id: 'image', label: '源图像', type: 'IMAGE' },
      { id: 'contrastIn', label: '对比度输入', type: 'NUMBER' },
    ],
    outputs: [{ id: 'image', label: '调色图像', type: 'IMAGE' }],
    params: [
      {
        key: 'brightness',
        label: '亮度',
        control: 'slider',
        defaultValue: 104,
        min: 40,
        max: 180,
        step: 1,
        unit: '%',
      },
      {
        key: 'contrast',
        label: '对比度',
        control: 'slider',
        defaultValue: 112,
        min: 50,
        max: 200,
        step: 1,
        unit: '%',
      },
      {
        key: 'saturation',
        label: '饱和度',
        control: 'slider',
        defaultValue: 108,
        min: 0,
        max: 200,
        step: 1,
        unit: '%',
      },
      {
        key: 'hue',
        label: '色相偏移',
        control: 'slider',
        defaultValue: 0,
        min: -180,
        max: 180,
        step: 1,
        unit: '°',
      },
      {
        key: 'sepia',
        label: '胶片暖调',
        control: 'slider',
        defaultValue: 8,
        min: 0,
        max: 100,
        step: 1,
        unit: '%',
        inspectorOnly: true,
      },
      {
        key: 'blur',
        label: '柔焦模糊',
        control: 'slider',
        defaultValue: 0,
        min: 0,
        max: 12,
        step: 0.5,
        unit: 'px',
        inspectorOnly: true,
      },
    ],
  },
  {
    type: 'text_overlay',
    title: '文字海报合成',
    category: 'composite',
    description: '在图像上叠加排版标题、副标题与品牌强调色条，生成可导出的海报成图。',
    width: 264,
    inputs: [
      { id: 'image', label: '底图', type: 'IMAGE' },
      { id: 'title', label: '主标题文本', type: 'TEXT' },
      { id: 'accent', label: '强调色', type: 'COLOR' },
    ],
    outputs: [{ id: 'image', label: '合成图像', type: 'IMAGE' }],
    params: [
      {
        key: 'fallbackTitle',
        label: '默认标题',
        control: 'text',
        defaultValue: '静谧结构主义 · 2026',
        placeholder: '输入叠加标题',
      },
      {
        key: 'subtitle',
        label: '副标题',
        control: 'text',
        defaultValue: 'ARCHIVAL VISUAL PIPELINE',
        placeholder: '输入副标题说明',
      },
      {
        key: 'position',
        label: '排版位置',
        control: 'select',
        defaultValue: 'bottom-left',
        options: [
          { value: 'bottom-left', label: '左下角（画册风）' },
          { value: 'center', label: '居中对称' },
          { value: 'top-left', label: '左上角' },
        ],
      },
      {
        key: 'fontSize',
        label: '字号',
        control: 'slider',
        defaultValue: 38,
        min: 20,
        max: 72,
        step: 2,
        unit: 'px',
      },
      {
        key: 'scrimOpacity',
        label: '暗角压暗',
        control: 'slider',
        defaultValue: 55,
        min: 0,
        max: 90,
        step: 5,
        unit: '%',
        inspectorOnly: true,
      },
    ],
  },
  {
    type: 'image_blend',
    title: '双图混合叠层',
    category: 'composite',
    description: '使用 Canvas 混合模式（滤色、叠加、正片叠底等）将两路图像无缝融合。',
    width: 256,
    inputs: [
      { id: 'base', label: '底层图像', type: 'IMAGE' },
      { id: 'overlay', label: '顶层图像', type: 'IMAGE' },
      { id: 'opacityIn', label: '不透明度', type: 'NUMBER' },
    ],
    outputs: [{ id: 'image', label: '混合图像', type: 'IMAGE' }],
    params: [
      {
        key: 'mode',
        label: '混合模式',
        control: 'select',
        defaultValue: 'screen',
        options: [
          { value: 'screen', label: '滤色 (Screen)' },
          { value: 'overlay', label: '叠加 (Overlay)' },
          { value: 'multiply', label: '正片叠底 (Multiply)' },
          { value: 'lighter', label: '线性减淡 (Lighter)' },
          { value: 'source-over', label: '正常覆盖 (Normal)' },
        ],
      },
      {
        key: 'opacity',
        label: '叠层不透明度',
        control: 'slider',
        defaultValue: 62,
        min: 0,
        max: 100,
        step: 1,
        unit: '%',
      },
    ],
  },
  {
    type: 'resize_frame',
    title: '画幅裁剪与装裱',
    category: 'image',
    description: '调整画幅比例并添加画廊级留白边框，适配海报、社媒或展示画框。',
    width: 256,
    inputs: [
      { id: 'image', label: '输入图像', type: 'IMAGE' },
      { id: 'frameColor', label: '边框颜色', type: 'COLOR' },
    ],
    outputs: [{ id: 'image', label: '成图输出', type: 'IMAGE' }],
    params: [
      {
        key: 'aspect',
        label: '画幅比例',
        control: 'select',
        defaultValue: '4:3',
        options: [
          { value: '4:3', label: '4:3 标准画幅' },
          { value: '16:9', label: '16:9 宽银幕' },
          { value: '1:1', label: '1:1 方形画框' },
        ],
      },
      {
        key: 'padding',
        label: '画框留白',
        control: 'slider',
        defaultValue: 28,
        min: 0,
        max: 72,
        step: 4,
        unit: 'px',
      },
      {
        key: 'defaultFrameColor',
        label: '默认边框色',
        control: 'color',
        defaultValue: '#161922',
      },
    ],
  },
  {
    type: 'image_preview',
    title: '图像预览输出',
    category: 'data',
    description: '实时呈现流水线最终渲染的高清画面，并支持一键下载 PNG 成图。',
    width: 286,
    inputs: [{ id: 'image', label: '预览图像', type: 'IMAGE' }],
    outputs: [{ id: 'image', label: '透传图像', type: 'IMAGE' }],
    params: [
      {
        key: 'filename',
        label: '导出文件名',
        control: 'text',
        defaultValue: 'flowdeck-output.png',
        inspectorOnly: true,
      },
    ],
  },

  // 3. 文本与模板
  {
    type: 'text_input',
    title: '文本输入卡片',
    category: 'text',
    description: '提供静态或可编辑的多行文本内容，常用于标题、文案与模板变量。',
    width: 244,
    inputs: [],
    outputs: [{ id: 'text', label: '文本输出', type: 'TEXT' }],
    params: [
      {
        key: 'value',
        label: '文本内容',
        control: 'textarea',
        defaultValue: '光影与混凝土诗学',
        placeholder: '输入文本内容...',
      },
    ],
  },
  {
    type: 'template_merge',
    title: '模板变量拼接',
    category: 'text',
    description: '使用 {{a}} 与 {{b}} 占位符将多路输入动态拼接成结构化文本。',
    width: 256,
    inputs: [
      { id: 'a', label: '变量 a', type: 'ANY' },
      { id: 'b', label: '变量 b', type: 'ANY' },
    ],
    outputs: [{ id: 'text', label: '拼接文本', type: 'TEXT' }],
    params: [
      {
        key: 'template',
        label: '模板格式',
        control: 'text',
        defaultValue: '{{a}} · 第 {{b}} 辑',
        placeholder: '使用 {{a}} 与 {{b}}',
      },
    ],
  },
  {
    type: 'text_transform',
    title: '文本格式转换',
    category: 'text',
    description: '对输入文本执行大小写规范、首尾去空、反转或字符计数。',
    width: 244,
    inputs: [{ id: 'text', label: '输入文本', type: 'TEXT' }],
    outputs: [
      { id: 'text', label: '转换结果', type: 'TEXT' },
      { id: 'length', label: '字符长度', type: 'NUMBER' },
    ],
    params: [
      {
        key: 'mode',
        label: '处理方式',
        control: 'select',
        defaultValue: 'upper',
        options: [
          { value: 'upper', label: '全部大写' },
          { value: 'lower', label: '全部小写' },
          { value: 'trim', label: '去除首尾空格' },
          { value: 'bracket', label: '添加书名号「」' },
        ],
      },
    ],
  },

  // 4. 数值与逻辑
  {
    type: 'number_slider',
    title: '数值参数滑块',
    category: 'logic',
    description: '精确输出可控数值参数，驱动滤镜强度、混合透明度或数学公式。',
    width: 232,
    inputs: [],
    outputs: [{ id: 'value', label: '数值输出', type: 'NUMBER' }],
    params: [
      {
        key: 'value',
        label: '当前数值',
        control: 'slider',
        defaultValue: 120,
        min: 0,
        max: 200,
        step: 1,
      },
      {
        key: 'min',
        label: '最小值',
        control: 'number',
        defaultValue: 0,
        inspectorOnly: true,
      },
      {
        key: 'max',
        label: '最大值',
        control: 'number',
        defaultValue: 200,
        inspectorOnly: true,
      },
    ],
  },
  {
    type: 'math_operation',
    title: '数学公式运算',
    category: 'logic',
    description: '对两路数值进行加减乘除、取模或最大值/最小值计算。',
    width: 244,
    inputs: [
      { id: 'a', label: '数值 A', type: 'NUMBER' },
      { id: 'b', label: '数值 B', type: 'NUMBER' },
    ],
    outputs: [{ id: 'result', label: '运算结果', type: 'NUMBER' }],
    params: [
      {
        key: 'operator',
        label: '运算符',
        control: 'select',
        defaultValue: 'multiply',
        options: [
          { value: 'add', label: '相加 (A + B)' },
          { value: 'subtract', label: '相减 (A - B)' },
          { value: 'multiply', label: '相乘 (A × B)' },
          { value: 'divide', label: '相除 (A ÷ B)' },
          { value: 'max', label: '取最大值' },
          { value: 'min', label: '取最小值' },
        ],
      },
      {
        key: 'fallbackB',
        label: '默认 B 值',
        control: 'number',
        defaultValue: 2,
      },
    ],
  },
  {
    type: 'condition_switch',
    title: '条件分支路由',
    category: 'logic',
    description: '根据输入数值是否达到阈值，动态路由 True 或 False 分支数据。',
    width: 252,
    inputs: [
      { id: 'score', label: '判断值', type: 'NUMBER' },
      { id: 'whenTrue', label: '满足条件输出', type: 'ANY' },
      { id: 'whenFalse', label: '不满足输出', type: 'ANY' },
    ],
    outputs: [
      { id: 'output', label: '路由结果', type: 'ANY' },
      { id: 'matched', label: '命中标志', type: 'NUMBER' },
    ],
    params: [
      {
        key: 'operator',
        label: '比较规则',
        control: 'select',
        defaultValue: 'gte',
        options: [
          { value: 'gte', label: '大于等于 (≥)' },
          { value: 'gt', label: '严格大于 (>)' },
          { value: 'lt', label: '小于 (<)' },
          { value: 'eq', label: '等于 (=)' },
        ],
      },
      {
        key: 'threshold',
        label: '阈值',
        control: 'number',
        defaultValue: 100,
      },
    ],
  },

  // 5. 色彩、数据与监视
  {
    type: 'color_palette',
    title: '调色板生成器',
    category: 'composite',
    description: '依据基准色与色彩和声规则计算主强调色与配套色板 JSON 数据。',
    width: 244,
    inputs: [],
    outputs: [
      { id: 'color', label: '主强调色', type: 'COLOR' },
      { id: 'palette', label: '完整色板', type: 'DATA' },
    ],
    params: [
      {
        key: 'baseColor',
        label: '基准色',
        control: 'color',
        defaultValue: '#F59E0B',
      },
      {
        key: 'harmony',
        label: '配色模式',
        control: 'select',
        defaultValue: 'complementary',
        options: [
          { value: 'complementary', label: '互补对比色' },
          { value: 'analogous', label: '邻近和谐色' },
          { value: 'triad', label: '三元平衡色' },
          { value: 'monochrome', label: '单色明度阶' },
        ],
      },
    ],
  },
  {
    type: 'json_builder',
    title: 'JSON 数据封装',
    category: 'data',
    description: '将多路标题、指标与结构化对象聚合为标准 JSON 载荷，供下游消费。',
    width: 256,
    inputs: [
      { id: 'title', label: '标题字段', type: 'TEXT' },
      { id: 'metric', label: '数值字段', type: 'NUMBER' },
      { id: 'meta', label: '附加对象', type: 'DATA' },
    ],
    outputs: [{ id: 'json', label: 'JSON 输出', type: 'DATA' }],
    params: [
      {
        key: 'tag',
        label: '批次标识',
        control: 'text',
        defaultValue: 'studio-edition-01',
      },
    ],
  },
  {
    type: 'json_extract',
    title: '数据路径提取',
    category: 'data',
    description: '按点分路径（如 meta.palette.0 或 tag）从 JSON 对象中提取文本字段。',
    width: 244,
    inputs: [{ id: 'data', label: '输入数据', type: 'DATA' }],
    outputs: [{ id: 'value', label: '提取文本', type: 'TEXT' }],
    params: [
      {
        key: 'path',
        label: '字段路径',
        control: 'text',
        defaultValue: 'title',
        placeholder: '例如 title 或 meta.colors.0',
      },
    ],
  },
  {
    type: 'data_inspector',
    title: '数据监视输出',
    category: 'data',
    description: '以结构化等宽字体实时展示任意节点的文本、数值或 JSON 执行结果。',
    width: 276,
    inputs: [{ id: 'input', label: '监视数据', type: 'ANY' }],
    outputs: [],
    params: [
      {
        key: 'format',
        label: '显示格式',
        control: 'select',
        defaultValue: 'pretty',
        options: [
          { value: 'pretty', label: '格式化 JSON' },
          { value: 'compact', label: '紧凑单行' },
        ],
        inspectorOnly: true,
      },
    ],
  },
];

export const NODE_DEFINITION_MAP: Record<string, NodeDefinition> = Object.fromEntries(
  NODE_DEFINITIONS.map((def) => [def.type, def])
);

export function getDefaultParamsForNode(type: string): Record<string, string | number | boolean> {
  const def = NODE_DEFINITION_MAP[type];
  if (!def) return {};
  const result: Record<string, string | number | boolean> = {};
  for (const param of def.params) {
    result[param.key] = param.defaultValue;
  }
  return result;
}
