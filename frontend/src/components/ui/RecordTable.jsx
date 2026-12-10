import { useState } from 'react';
import { Alert, Button, Checkbox, Empty, Grid, Pagination, Spin, Table } from 'antd';

export default function RecordTable({ columns, headingKey, error, onRetry, collapsible, mobileRender, mobileSelecting, ...props }) {
  const screens = Grid.useBreakpoint();
  const [localPage, setLocalPage] = useState(1);
  const [selecting, setSelecting] = useState(false);
  if (error) return <Alert showIcon type="error" title={error} action={<Button onClick={onRetry}>Thử lại</Button>} />;
  if (screens.lg !== false || !columns?.length) return <Table {...props} columns={columns} />;

  const data = props.dataSource || [];
  const pagination = props.pagination === false ? null : props.pagination || {};
  const pageSize = pagination?.pageSize || 10;
  const current = pagination?.current || Math.min(localPage, Math.max(1, Math.ceil(data.length / pageSize)));
  const rows = pagination && pagination.total === undefined ? data.slice((current - 1) * pageSize, current * pageSize) : data;
  const selection = props.rowSelection;
  const showMobileCheckboxes = mobileSelecting ?? selecting;
  const selected = selection?.selectedRowKeys || [];
  const keyOf = record => typeof props.rowKey === 'function' ? props.rowKey(record) : record[props.rowKey || 'key'];
  const cell = (key, record, index) => {
    const column = columns.find(item => item.key === key || item.dataIndex === key);
    if (!column) return null;
    const path = Array.isArray(column.dataIndex) ? column.dataIndex : [column.dataIndex];
    const value = path.reduce((item, part) => item?.[part], record);
    return column.render ? column.render(value, record, index) : value;
  };
  const heading = columns.find(column => column.key === headingKey) || columns[0];
  const fields = (record, index) => <dl>{columns.filter(column => column !== heading && column.key !== 'actions').map(column =>
    <div key={column.key || column.dataIndex}><dt>{column.title}</dt><dd>{cell(column.key || column.dataIndex, record, index)}</dd></div>
  )}</dl>;
  const fallback = (record, index) => <>
    {collapsible ? <details><summary>{cell(heading.key, record, index)}</summary>{fields(record, index)}</details>
      : <><h3>{cell(heading.key, record, index)}</h3>{fields(record, index)}</>}
    <div className="record-actions">{cell('actions', record, index)}</div>
  </>;

  return <section className="mobile-record-list">
    {selection && mobileSelecting === undefined && <div className="record-selection-toolbar">
      <Button onClick={() => { setSelecting(!selecting); if (selecting) selection.onChange?.([], []); }}>
        {selecting ? 'Xong' : 'Chọn nhiều'}
      </Button>
      {selecting && <span role="status">Đã chọn {selected.length}</span>}
    </div>}
    <Spin spinning={Boolean(props.loading)}>
      {rows.map((record, index) => <article className="mobile-record" key={keyOf(record)}>
        {selection && showMobileCheckboxes && <Checkbox
          {...selection.getCheckboxProps?.(record)}
          checked={selected.includes(keyOf(record))}
          aria-label={'Chọn ' + (record.full_name || record.title || 'câu hỏi ' + record.id)}
          onChange={event => {
            const keys = event.target.checked ? [...selected, keyOf(record)] : selected.filter(key => key !== keyOf(record));
            selection.onChange?.(keys, data.filter(item => keys.includes(keyOf(item))));
          }}
        />}
        <div className="record-content">{mobileRender ? mobileRender(record, key => cell(key, record, index)) : fallback(record, index)}</div>
      </article>)}
      {!rows.length && (props.locale?.emptyText || <Empty description="Chưa có dữ liệu" />)}
    </Spin>
    {pagination && <div className="record-pagination">
      {pagination.showTotal && <p className="record-secondary">{pagination.showTotal(pagination.total ?? data.length, [(current - 1) * pageSize + 1, Math.min(current * pageSize, pagination.total ?? data.length)])}</p>}
      <Pagination {...pagination} showTotal={undefined} total={pagination.total ?? data.length} simple
      pageSize={pageSize} showSizeChanger={false} onChange={(page, size) => {
        setLocalPage(page);
        pagination.onChange?.(page, size);
      }} current={current} /></div>}
  </section>;
}
