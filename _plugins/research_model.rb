# Checks _data/research_model.yaml (the model drawn on /research/) against the
# rest of the site on every build, and warns about anything that does not line
# up: a project, interactive paper or publication named in the model that does
# not exist, a link in a thrust's story that leads to no page, and a project,
# paper or publication that exists but is placed in no thrust. It only warns:
# the page is drawn by _includes/research-model.html whether or not this runs.

module Jekyll
  class ResearchModelCheck < Generator
    safe true
    priority :lowest

    LABEL = "Research model:".freeze

    def generate(site)
      model = site.data["research_model"]
      return unless model.is_a?(Hash)

      layers = Array(model["layers"]).map { |layer| layer["id"].to_s }
      thrusts = Array(model["thrusts"])
      left_out = model["unassigned"].is_a?(Hash) ? model["unassigned"] : {}

      cards = Array(site.data["projects"]).map { |card| card["title"].to_s }
      citations = Array(site.data["citations"]).map { |citation| citation["id"].to_s }
      collection = site.collections["papers"]
      papers = collection ? collection.docs.map(&:basename_without_ext) : []

      urls = (site.pages + site.documents).map { |item| item.url.to_s }
      placed = { "projects" => [], "papers" => [], "publications" => [] }

      thrusts.each do |thrust|
        name = thrust["id"] || thrust["name"]

        # links in the story are written from the site root
        dead = thrust["story"].to_s.scan(/\]\((\/[^)\s#?]*)/).flatten.uniq.reject do |link|
          urls.include?(link) || urls.include?(link + "index.html")
        end
        warn "thrust '#{name}' has story links that lead to no page: #{dead.join(', ')}" unless dead.empty?

        Array(thrust["work"]).each do |cell|
          layer = cell["layer"].to_s
          unless layer == "all" || layers.include?(layer)
            warn "thrust '#{name}' works in a layer that is not defined: '#{layer}'"
          end
          check(name, "project", Array(cell["projects"]), cards)
          check(name, "interactive paper", Array(cell["papers"]), papers)
          placed["projects"].concat(Array(cell["projects"]).map(&:to_s))
          placed["papers"].concat(Array(cell["papers"]).map(&:to_s))
        end

        ids = Array(thrust["publications"])
        numeric = ids.reject { |id| id.is_a?(String) }
        unless numeric.empty?
          warn "thrust '#{name}' lists publication ids without quotes: #{numeric.join(', ')}"
        end
        check(name, "publication", ids, citations)
        placed["publications"].concat(ids.map(&:to_s))
      end

      report("project", cards, placed["projects"], [])
      report("interactive paper", papers, placed["papers"], Array(left_out["papers"]))
      report("publication", citations, placed["publications"], Array(left_out["publications"]))
    rescue StandardError => e
      warn "check skipped (#{e.class}: #{e.message})"
    end

    private

    # names in the model that match nothing on the site
    def check(thrust, kind, named, known)
      unknown = named.map(&:to_s) - known
      return if unknown.empty?

      warn "thrust '#{thrust}' names #{kind}s that do not exist: #{unknown.join(', ')}"
    end

    # things on the site that the model does not place anywhere
    def report(kind, known, placed, left_out)
      missing = known - placed - left_out.map(&:to_s)
      return if missing.empty?

      warn "#{missing.size} #{kind}#{missing.size == 1 ? ' is' : 's are'} in no thrust: #{missing.join(', ')}"
    end

    def warn(message)
      Jekyll.logger.warn LABEL, message
    end
  end
end
