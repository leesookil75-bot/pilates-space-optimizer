'use client';
import dynamic from 'next/dynamic';

const Viewer3D = dynamic(() => import('./Viewer3D'), {
  ssr: false,
  loading: () => (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#eef0f3', color: '#888' }}>
      3D 화면 불러오는 중...
    </div>
  ),
});

export default Viewer3D;
