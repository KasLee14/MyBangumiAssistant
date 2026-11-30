/**
 * 内容卡片元数据
 *
 * 职责：聚合 12 张卡片的展示元数据，键序即工具与实验室顺序。
 * 边界：不含字段类型、渲染与生成逻辑。
 */
import type { ContentKind, ContentMeta } from '../../types/content';
import { subjectCardsMeta } from './impl/SubjectCards/SubjectCards.meta';
import { statsCardMeta } from './impl/StatsCard/StatsCard.meta';
import { progressViewMeta } from './impl/ProgressView/ProgressView.meta';
import { infoBoxMeta } from './impl/InfoBox/InfoBox.meta';
import { dataTableMeta } from './impl/DataTable/DataTable.meta';
import { timelineMeta } from './impl/Timeline/Timeline.meta';
import { tagCloudMeta } from './impl/TagCloud/TagCloud.meta';
import { galleryMeta } from './impl/Gallery/Gallery.meta';
import { compareTableMeta } from './impl/CompareTable/CompareTable.meta';
import { quoteBlockMeta } from './impl/QuoteBlock/QuoteBlock.meta';
import { calloutMeta } from './impl/Callout/Callout.meta';
import { linkListMeta } from './impl/LinkList/LinkList.meta';

/** 全部卡片：键序即工具声明与实验室左列顺序 */
export const CONTENT_META = {
  SubjectCards: subjectCardsMeta,
  StatsCard: statsCardMeta,
  ProgressView: progressViewMeta,
  InfoBox: infoBoxMeta,
  DataTable: dataTableMeta,
  Timeline: timelineMeta,
  TagCloud: tagCloudMeta,
  Gallery: galleryMeta,
  CompareTable: compareTableMeta,
  QuoteBlock: quoteBlockMeta,
  Callout: calloutMeta,
  LinkList: linkListMeta,
} as const satisfies Record<ContentKind, ContentMeta>;
