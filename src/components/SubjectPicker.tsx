import { DeleteOutlined, TeamOutlined, UserOutlined, GlobalOutlined } from '@ant-design/icons';
import { Button, Select, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { kbPermHints, kbPermLabels, type Directory, type KbPerm, type Subject } from '../enterprise';

/** 名单里的一项：可以是「全员」「某个部门」「某个人」，知识库协作者还带一个权限档位。 */
export type PickedSubject = Subject & { perm?: KbPerm; permLabel?: string };

interface Props {
  value: PickedSubject[];
  onChange: (next: PickedSubject[]) => void;
  /** 是否需要给每一项选权限档位（知识库协作者需要，应用可见范围不需要） */
  withPerm?: boolean;
  /** 新加一项时默认的权限档位 */
  defaultPerm?: KbPerm;
  label: string;
}

const keyOf = (item: Subject) => `${item.subjectType}:${item.subjectId}`;

/** 选择「谁」：从部门和成员名单里挑，已选的显示成一行，可以删除或调整权限。 */
export default function SubjectPicker({ value, onChange, withPerm = false, defaultPerm = 'read', label }: Props) {
  const [directory, setDirectory] = useState<Directory>({ departments: [], users: [] });

  useEffect(() => {
    void api<Directory>('/directory')
      .then(setDirectory)
      .catch(() => undefined);
  }, []);

  const nameOf = (item: Subject) => {
    if (item.subjectType === 'all') {
      return '全员';
    }
    if (item.subjectType === 'dept') {
      return directory.departments.find((dept) => dept.id === item.subjectId)?.name ?? item.label ?? '（已删除）';
    }
    return directory.users.find((user) => user.id === item.subjectId)?.name ?? item.label ?? '（已删除）';
  };

  const taken = new Set(value.map(keyOf));
  const options = [
    { value: 'all:', label: '全员', disabled: taken.has('all:') },
    {
      label: '部门',
      options: directory.departments.map((dept) => ({ value: `dept:${dept.id}`, label: dept.name, disabled: taken.has(`dept:${dept.id}`) })),
    },
    {
      label: '成员',
      options: directory.users.map((user) => ({
        value: `user:${user.id}`,
        label: `${user.name}${user.deptName ? `（${user.deptName}）` : ''}`,
        disabled: taken.has(`user:${user.id}`),
      })),
    },
  ];

  const add = (picked: string) => {
    const [subjectType, ...rest] = picked.split(':');
    const next: PickedSubject = { subjectType: subjectType as Subject['subjectType'], subjectId: rest.join(':') };
    onChange([...value, withPerm ? { ...next, perm: defaultPerm } : next]);
  };

  const icon = (item: Subject) =>
    item.subjectType === 'all' ? <GlobalOutlined /> : item.subjectType === 'dept' ? <TeamOutlined /> : <UserOutlined />;

  return (
    <div className="visibility-box">
      {value.length ? (
        value.map((item) => (
          <div key={keyOf(item)} className="version-item">
            <span>
              <Tag icon={icon(item)}>{item.subjectType === 'all' ? '全员' : item.subjectType === 'dept' ? '部门' : '成员'}</Tag>
              <strong>{item.subjectType === 'all' ? '公司所有人' : nameOf(item)}</strong>
            </span>
            <span className="member-actions">
              {withPerm ? (
                <Select<KbPerm>
                  size="small"
                  value={item.perm}
                  aria-label={`${nameOf(item)}的权限`}
                  style={{ width: 150 }}
                  options={(Object.keys(kbPermLabels) as KbPerm[]).map((perm) => ({ value: perm, label: kbPermLabels[perm], title: kbPermHints[perm] }))}
                  onChange={(perm) => onChange(value.map((current) => (keyOf(current) === keyOf(item) ? { ...current, perm } : current)))}
                />
              ) : null}
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                aria-label={`移除${nameOf(item)}`}
                onClick={() => onChange(value.filter((current) => keyOf(current) !== keyOf(item)))}
              />
            </span>
          </div>
        ))
      ) : null}
      <Select
        showSearch
        value={null}
        placeholder={label}
        aria-label={label}
        options={options}
        optionFilterProp="label"
        onChange={(picked) => picked !== null && add(picked)}
      />
    </div>
  );
}
