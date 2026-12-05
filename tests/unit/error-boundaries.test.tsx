import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ErrorPage from '@/app/error';
import GlobalError from '@/app/global-error';

const technicalError = Object.assign(new Error('mongodb://admin:secreto@host/epsilon'), {
  digest: 'digest-123',
});

describe('fronteras de error', () => {
  it('la página global reemplaza el layout y no filtra el mensaje técnico', () => {
    const html = renderToStaticMarkup(<GlobalError error={technicalError} reset={() => {}} />);

    expect(html).toContain('<html lang="es">');
    expect(html).toContain('Algo salió mal');
    expect(html).toContain('Referencia: digest-123');
    expect(html).not.toContain('mongodb://');
    expect(html).not.toContain('secreto');
    expect(html).not.toContain('Error:');
  });

  it('la página de error pública solo muestra la referencia interna', () => {
    const html = renderToStaticMarkup(<ErrorPage error={technicalError} reset={() => {}} />);

    expect(html).toContain('Algo salió mal');
    expect(html).toContain('Referencia: digest-123');
    expect(html).not.toContain('mongodb://');
    expect(html).not.toContain('secreto');
    expect(html).not.toContain('Error:');
  });

  it('omite la referencia cuando Next no entrega un digest', () => {
    const html = renderToStaticMarkup(
      <GlobalError error={new Error('fallo temporal')} reset={() => {}} />,
    );

    expect(html).not.toContain('Referencia:');
    expect(html).not.toContain('fallo temporal');
  });
});
