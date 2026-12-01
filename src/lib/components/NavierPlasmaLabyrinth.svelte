<script>
  import ArenaViewport from './ArenaViewport.svelte';
  import { createEventDispatcher } from 'svelte';
  const dispatch = createEventDispatcher();
  export let active = true;
</script>
{#if active}<ArenaViewport mode="fluid" on:score={(event) => dispatch('score', event.detail)} />{:else}<div class="sr-only">Fluid arena inactive</div>{/if}
