<script context="module">
  export const prerender = true;
</script>

<script>
  import '../app.css';
  import { onMount } from 'svelte';

  onMount(() => {
    const root = document.documentElement;
    const saved = localStorage.getItem('gsa-theme') || 'singularity';
    root.dataset.theme = saved;
  });
</script>

<svelte:head>
  <title>GRAVI-SONIC ARENA — Physics Arcade</title>
  <meta name="color-scheme" content="dark light" />
</svelte:head>

<slot />
