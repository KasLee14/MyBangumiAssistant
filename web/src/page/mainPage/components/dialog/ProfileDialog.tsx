/**
 * 本人账号弹窗
 *
 * 职责：在设置里承载本人账号表单。
 * 边界：不联网校验账号，也不读收藏。
 */
import type { ReactNode } from 'react';

import { useActions } from '../../../../store';
import { Modal } from './Modal';
import { ProfileForm } from './ProfileForm';

/** 本人账号弹窗 */
export function ProfileDialog(): ReactNode {
  const actions = useActions();
  return (
    <Modal title="我的 Bangumi 账号" onClose={actions.closePane}>
      <ProfileForm onDone={actions.closePane} />
    </Modal>
  );
}
