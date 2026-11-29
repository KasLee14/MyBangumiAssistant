import type { JsonSchema } from '../../../../support/tool-schema.js';
import { subjectSummarySchema, paginationExtraProperties } from '../../subject/subject-output.js';
import { withAccessContext, submissionRejectionSchema } from '../../contract/access-context.js';
import { resourceImagesSchema, resourceImageSchema } from '../resource-images.js';

/**
 * 固定工具输入 schema
 *
 * 职责：各工具的输入契约；由目录在登记时整体覆盖默认输入。
 * 边界：只描述输入形状，不参与输出装配，也不放宽校验。
 */

export const RESOURCE_INPUT_SCHEMAS: Record<string, JsonSchema> = {
  "get_episode_details": {"type":"object","properties":{"episode_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"include":{"type":"array","items":{"type":"string","enum":["description","stats"]},"maxItems":2,"uniqueItems":true,"default":["description"]}},"required":["episode_id"],"additionalProperties":false},
  "get_character_details": {"type":"object","properties":{"character_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"include":{"type":"array","items":{"type":"string","enum":["summary","infobox","bio","stats"]},"maxItems":4,"uniqueItems":true,"default":["summary"]}},"required":["character_id"],"additionalProperties":false},
  "get_person_details": {"type":"object","properties":{"person_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"include":{"type":"array","items":{"type":"string","enum":["summary","infobox","bio","stats"]},"maxItems":4,"uniqueItems":true,"default":["summary"]}},"required":["person_id"],"additionalProperties":false},
  "get_user_info": {"type":"object","properties":{"username":{"type":"string","minLength":1,"maxLength":100,"description":"本人私有资料必须使用 -；任何显式用户名或用户ID均仅使用匿名公开接口。","pattern":"^(?:-|[A-Za-z0-9_]+)$"},"include":{"type":"array","items":{"type":"string","enum":["sign"]},"maxItems":1,"uniqueItems":true,"default":["sign"]}},"required":["username"],"additionalProperties":false},
  "get_person_revision": {"type":"object","properties":{"revision_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"include":{"type":"array","items":{"type":"string","enum":["content"]},"maxItems":1,"uniqueItems":true,"default":["content"]},"version_limit":{"type":"integer","minimum":1,"maximum":20,"default":10},"version_offset":{"type":"integer","minimum":0,"maximum":10000,"default":0}},"required":["revision_id"],"additionalProperties":false},
  "get_character_revision": {"type":"object","properties":{"revision_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"include":{"type":"array","items":{"type":"string","enum":["content"]},"maxItems":1,"uniqueItems":true,"default":["content"]},"version_limit":{"type":"integer","minimum":1,"maximum":20,"default":10},"version_offset":{"type":"integer","minimum":0,"maximum":10000,"default":0}},"required":["revision_id"],"additionalProperties":false},
  "get_subject_revision": {"type":"object","properties":{"revision_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"include":{"type":"array","items":{"type":"string","enum":["content"]},"maxItems":1,"uniqueItems":true,"default":["content"]},"version_limit":{"type":"integer","minimum":1,"maximum":20,"default":10},"version_offset":{"type":"integer","minimum":0,"maximum":10000,"default":0}},"required":["revision_id"],"additionalProperties":false},
  "get_episode_revision": {"type":"object","properties":{"revision_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"include":{"type":"array","items":{"type":"string","enum":["content"]},"maxItems":1,"uniqueItems":true,"default":["content"]},"version_limit":{"type":"integer","minimum":1,"maximum":20,"default":10},"version_offset":{"type":"integer","minimum":0,"maximum":10000,"default":0}},"required":["revision_id"],"additionalProperties":false},
  "get_index": {"type":"object","properties":{"index_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"own":{"type":"boolean","description":"需要本人私有目录或收藏现状时设 true，使用本应用账户会话。","default":false},"include":{"type":"array","items":{"type":"string","enum":["description","stats"]},"maxItems":2,"uniqueItems":true}},"required":["index_id"],"additionalProperties":false,"oneOf":[{"type":"object","properties":{"index_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"own":{"type":"boolean","const":false,"default":false},"include":{"type":"array","items":{"type":"string","enum":["description","stats"]},"maxItems":2,"uniqueItems":true,"default":["description"]}},"required":["index_id"],"additionalProperties":false},{"type":"object","properties":{"index_id":{"type":"integer","minimum":1,"maximum":9007199254740991},"own":{"type":"boolean","const":true}},"required":["index_id","own"],"additionalProperties":false}]},
};

