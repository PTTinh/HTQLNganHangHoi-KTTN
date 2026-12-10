import { Alert, Button, Card, Empty, Grid, Input, Pagination, Spin } from 'antd';
import { FileOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons';
import { BrandMark } from '../BrandLogo';

function bestScore(deck) {
  return deck.best_score == null ? '—' : Number(deck.best_score).toLocaleString('vi-VN');
}

export default function PracticeDeckBrowser({
  decks, selectedId, onSelect, search, onSearch, pagination, loading, error, onRetry, upload, renderActions,
}) {
  const isCompact = Grid.useBreakpoint().lg === false;
  const selected = decks.find((deck) => deck.id === selectedId) || (!isCompact ? decks[0] : null);

  const renderDetail = (deck) => (
    <section className="app-card practice-deck-detail" aria-label={'Chi tiết bộ đề ' + deck.title}>
      <div className="practice-deck-cover">
        <BrandMark size={33} />
        <h2>{deck.title}</h2>
      </div>
      <div className="practice-deck-detail-body">
        {deck.original_filename && <p className="practice-deck-source"><FileOutlined aria-hidden="true" /> {deck.original_filename}</p>}
        <dl className="practice-deck-stats">
          <div><dt>Số câu hỏi</dt><dd>{deck.question_count}</dd></div>
          <div><dt>Đã luyện</dt><dd>{deck.attempts_count ?? 0} lần</dd></div>
          <div><dt>Điểm cao nhất</dt><dd>{bestScore(deck)}</dd></div>
        </dl>
        {renderActions(deck)}
      </div>
    </section>
  );

  return (
    <div className={`practice-deck-browser${selected && !isCompact ? ' practice-deck-browser--split' : ''}`}>
      <Card className="app-card practice-deck-list">
        <header className="practice-deck-list-heading">
          <h2>Danh sách bộ đề</h2>
          {upload}
        </header>
        <Input
          allowClear
          prefix={<SearchOutlined aria-hidden="true" />}
          aria-label="Tìm bộ đề ôn tập"
          placeholder="Tìm bộ đề..."
          maxLength={255}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
        {error ? (
          <Alert type="error" showIcon title={error} action={<Button onClick={onRetry}>Thử lại</Button>} />
        ) : (
          <Spin spinning={loading}>
            {decks.length ? (
              <>
                <div className="practice-deck-columns" aria-hidden="true">
                  <span>Tên bộ đề</span><span>Đã luyện</span><span>Điểm cao nhất</span>
                </div>
                <ul className="practice-deck-rows" aria-label="Bộ đề ôn tập">
                  {decks.map((deck) => {
                    const active = selected?.id === deck.id;
                    return (
                      <li key={deck.id}>
                        <button
                          type="button"
                          className="practice-deck-row"
                          aria-pressed={active}
                          aria-label={[deck.title, deck.original_filename, 'Đã luyện ' + (deck.attempts_count ?? 0) + ' lần',
                            'Điểm cao nhất ' + (deck.best_score == null ? 'chưa có' : bestScore(deck))].filter(Boolean).join(' · ')}
                          onClick={() => onSelect(isCompact && active ? null : deck.id)}
                        >
                          <span className="practice-deck-row-name">
                            <span className="practice-deck-file-icon"><FileOutlined aria-hidden="true" /></span>
                            <span>
                              <strong>{deck.title}</strong>
                              {deck.original_filename && <span className="practice-deck-filename">{deck.original_filename}</span>}
                            </span>
                          </span>
                          <span className="practice-deck-row-attempts"><span className="practice-deck-mobile-label">Đã luyện </span>{deck.attempts_count ?? 0} lần</span>
                          <strong className="practice-deck-row-score"><span className="practice-deck-mobile-label">Cao nhất </span>{bestScore(deck)}</strong>
                          <RightOutlined className="practice-deck-chevron" aria-hidden="true" />
                        </button>
                        {isCompact && active && renderDetail(deck)}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : !loading && (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={search.trim() ? 'Không tìm thấy bộ đề phù hợp.' : 'Bạn chưa tạo bộ đề ôn tập nào.'} />
            )}
            {pagination.total > pagination.pageSize && <Pagination {...pagination} showSizeChanger={false} />}
          </Spin>
        )}
      </Card>
      {selected && !isCompact && !error && renderDetail(selected)}
    </div>
  );
}
