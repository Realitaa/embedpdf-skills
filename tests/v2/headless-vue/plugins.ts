import { createPluginRegistration } from '@embedpdf/core';
import { AnnotationPluginPackage } from '@embedpdf/plugin-annotation/vue';
import { DocumentManagerPluginPackage } from '@embedpdf/plugin-document-manager/vue';
import { ExportPluginPackage } from '@embedpdf/plugin-export/vue';
import { HistoryPluginPackage } from '@embedpdf/plugin-history/vue';
import { InteractionManagerPluginPackage } from '@embedpdf/plugin-interaction-manager/vue';
import { RenderPluginPackage } from '@embedpdf/plugin-render/vue';
import { ScrollPluginPackage } from '@embedpdf/plugin-scroll/vue';
import { SearchPluginPackage } from '@embedpdf/plugin-search/vue';
import { SelectionPluginPackage } from '@embedpdf/plugin-selection/vue';
import { ThumbnailPluginPackage } from '@embedpdf/plugin-thumbnail/vue';
import { ViewportPluginPackage } from '@embedpdf/plugin-viewport/vue';
import { ZoomMode, ZoomPluginPackage } from '@embedpdf/plugin-zoom/vue';

export const plugins = [
  createPluginRegistration(DocumentManagerPluginPackage, {
    initialDocuments: [{ url: '/report.pdf', documentId: 'report', name: 'report.pdf' }],
  }),
  createPluginRegistration(ViewportPluginPackage, { viewportGap: 16 }),
  createPluginRegistration(ScrollPluginPackage),
  createPluginRegistration(RenderPluginPackage),
  createPluginRegistration(ZoomPluginPackage, { defaultZoomLevel: ZoomMode.FitWidth }),
  createPluginRegistration(InteractionManagerPluginPackage),
  createPluginRegistration(SelectionPluginPackage),
  createPluginRegistration(HistoryPluginPackage),
  createPluginRegistration(AnnotationPluginPackage, { annotationAuthor: 'Rina' }),
  createPluginRegistration(SearchPluginPackage, { showAllResults: true }),
  createPluginRegistration(ThumbnailPluginPackage, { width: 120 }),
  createPluginRegistration(ExportPluginPackage, { defaultFileName: 'report.pdf' }),
];
