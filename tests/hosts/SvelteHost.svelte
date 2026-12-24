<script lang="ts">
  import ReportViewer from '../.generated/embedpdf-svelte/persistence/ReportViewer.svelte';
  import { reports } from './reports';

  let index = $state(0);
  window.show = (next) => (index = next);
</script>

<ReportViewer report={reports[index]} />
