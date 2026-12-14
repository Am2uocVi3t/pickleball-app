import { toBlob, toPng } from 'html-to-image';

interface ExportImageOptions {
  filename?: string;
  copyToClipboard?: boolean;
  fitScrollableContent?: boolean;
  minExportWidth?: number;
  /** Apply capture-only layouts independently of the device's media queries. */
  exportClassName?: string;
}

const nextPaint = () => new Promise<void>((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
});

/**
 * Xuất một thẻ DOM ra định dạng ảnh PNG chất lượng cao và tải về thiết bị
 */
export async function exportElementAsImage(
  elementId: string,
  options: ExportImageOptions = {}
): Promise<{ success: boolean; message: string }> {
  const {
    filename = 'pickleball-recap.png',
    copyToClipboard = false,
    fitScrollableContent = false,
    minExportWidth,
    exportClassName,
  } = options;

  const node = document.getElementById(elementId);
  if (!node) {
    return { success: false, message: `Không tìm thấy thẻ có id: ${elementId}` };
  }

  const originalNodeStyle = node.getAttribute('style');
  const originalClassName = node.className;
  const expandedRegions = Array.from(node.querySelectorAll<HTMLElement>('[data-export-expand]'));
  const originalRegionStyles = expandedRegions.map((region) => region.getAttribute('style'));
  let placeholder: HTMLDivElement | null = null;

  const restoreLayout = () => {
    node.className = originalClassName;
    if (originalNodeStyle === null) node.removeAttribute('style');
    else node.setAttribute('style', originalNodeStyle);

    expandedRegions.forEach((region, index) => {
      const originalStyle = originalRegionStyles[index];
      if (originalStyle === null) region.removeAttribute('style');
      else region.setAttribute('style', originalStyle);
    });

    placeholder?.remove();
  };

  try {
    await document.fonts.ready;
    // Read the active theme at capture time for both clipboard and download.
    const computedStyle = getComputedStyle(node);
    const backgroundColor = computedStyle.getPropertyValue('--recap-export-bg').trim()
      || (document.documentElement.dataset.theme === 'dark' ? '#17191d' : '#ffffff');
    let captureWidth: number | undefined;
    let captureHeight: number | undefined;

    if (fitScrollableContent) {
      const nodeRect = node.getBoundingClientRect();
      const horizontalPadding = parseFloat(computedStyle.paddingLeft) + parseFloat(computedStyle.paddingRight);
      const widestScrollableContent = expandedRegions.reduce(
        (width, region) => Math.max(width, region.scrollWidth),
        node.clientWidth,
      );
      const targetWidth = Math.ceil(Math.max(
        minExportWidth || nodeRect.width,
        widestScrollableContent + horizontalPadding,
      ));

      placeholder = document.createElement('div');
      placeholder.setAttribute('aria-hidden', 'true');
      placeholder.style.width = `${nodeRect.width}px`;
      placeholder.style.height = `${nodeRect.height}px`;
      placeholder.style.flex = 'none';
      node.parentElement?.insertBefore(placeholder, node);

      Object.assign(node.style, {
        position: 'fixed',
        left: '-100000px',
        top: '0',
        width: `${targetWidth}px`,
        maxWidth: 'none',
        height: 'auto',
        maxHeight: 'none',
        overflow: 'visible',
        transform: 'none',
        zIndex: '-1',
      });
      if (exportClassName) node.classList.add(exportClassName);

      expandedRegions.forEach((region) => {
        Object.assign(region.style, {
          width: '100%',
          maxWidth: 'none',
          height: 'auto',
          maxHeight: 'none',
          overflow: 'visible',
        });
      });

      // Cho ResponsiveContainer/Recharts cập nhật theo chiều rộng xuất ảnh.
      await nextPaint();
      await new Promise((resolve) => setTimeout(resolve, 80));

      const resizedRect = node.getBoundingClientRect();
      captureWidth = Math.ceil(resizedRect.width);
      captureHeight = Math.ceil(Math.max(resizedRect.height, node.scrollHeight));
    }
    // Tùy chỉnh chất lượng cao cho ảnh (Retina ready)
    const exportConfig = {
      quality: 0.95,
      pixelRatio: 2, // Đảm bảo độ sắc nét gấp đôi khi xem trên điện thoại
      backgroundColor,
      cacheBust: true,
      ...(captureWidth ? { width: captureWidth } : {}),
      ...(captureHeight ? { height: captureHeight } : {}),
      style: {
        transform: 'none',
        position: 'static',
        left: 'auto',
        top: 'auto',
        zIndex: 'auto',
        width: captureWidth ? `${captureWidth}px` : undefined,
        height: captureHeight ? `${captureHeight}px` : undefined,
        maxWidth: 'none',
        maxHeight: 'none',
        overflow: 'visible',
        backgroundColor,
        color: computedStyle.color,
        borderRadius: computedStyle.borderRadius,
      },
    };

    if (copyToClipboard && navigator.clipboard && window.ClipboardItem) {
      const blob = await toBlob(node, exportConfig);
      if (blob) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        return { success: true, message: 'Đã copy ảnh vào bộ nhớ tạm! Bạn có thể dán (Ctrl+V) vào Zalo/Messenger.' };
      }
    }

    // Tải file về máy
    const dataUrl = await toPng(node, exportConfig);
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    return { success: true, message: `Đã lưu ảnh ${filename} vào thiết bị thành công!` };
  } catch (error) {
    console.error('Lỗi khi xuất ảnh:', error);
    return { success: false, message: 'Có lỗi xảy ra khi tạo ảnh. Vui lòng thử lại.' };
  } finally {
    restoreLayout();
  }
}
